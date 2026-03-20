use super::error::StorageError;
use super::paths::{mega_join, normalize_rel_path};
use super::{AssetKind, AssetNode};
use serde_json::Value;
use std::collections::hash_map::DefaultHasher;
use std::hash::{Hash, Hasher};
use std::path::{Path, PathBuf};
use std::process::Command;

pub struct MegaCmdStorage {
    remote_root: String,
    /// e.g. `mega-` → `mega-ls`, `mega-get`, `mega-put`
    cmd_prefix: String,
}

impl MegaCmdStorage {
    pub fn from_config(config: &Value) -> Result<Self, StorageError> {
        let root = config
            .get("rootPath")
            .or_else(|| config.get("root_path"))
            .and_then(|x| x.as_str())
            .ok_or_else(|| StorageError::Other("mega storage requires rootPath".into()))?
            .to_string();
        let cmd_prefix = config
            .get("megaCmdPrefix")
            .or_else(|| config.get("mega_cmd_prefix"))
            .and_then(|x| x.as_str())
            .unwrap_or("mega-")
            .to_string();
        Ok(Self {
            remote_root: root,
            cmd_prefix,
        })
    }

    fn bin(&self, name: &str) -> String {
        format!("{}{}", self.cmd_prefix, name)
    }

    fn run(&self, name: &str, args: &[String]) -> Result<String, StorageError> {
        let program = self.bin(name);
        let out = Command::new(&program)
            .args(args)
            .output()
            .map_err(|e| StorageError::MegaCmd(format!("failed to run {program}: {e}")))?;
        if !out.status.success() {
            let stderr = String::from_utf8_lossy(&out.stderr);
            let stdout = String::from_utf8_lossy(&out.stdout);
            return Err(StorageError::MegaCmd(format!(
                "{program} failed: {stderr}\n{stdout}"
            )));
        }
        String::from_utf8(out.stdout).map_err(|e| StorageError::Parse(e.to_string()))
    }

    pub fn list_children(&self, parent_rel: &str) -> Result<Vec<AssetNode>, StorageError> {
        let parent_norm = normalize_rel_path(parent_rel)?;
        let remote = mega_join(&self.remote_root, &parent_norm)?;
        let output = self.run("ls", &["-l".into(), remote.clone()])?;
        parse_mega_ls_long(&output, &parent_norm)
    }

    pub fn materialize_file(
        &self,
        rel_file: &str,
        cache_dir: &Path,
    ) -> Result<PathBuf, StorageError> {
        let rel_norm = normalize_rel_path(rel_file)?;
        if rel_norm.is_empty() {
            return Err(StorageError::Other("empty file path".into()));
        }
        let remote = mega_join(&self.remote_root, &rel_norm)?;
        std::fs::create_dir_all(cache_dir).map_err(StorageError::Io)?;
        let hash = short_hash(&remote);
        let sub = cache_dir.join(&hash);
        std::fs::create_dir_all(&sub).map_err(StorageError::Io)?;
        let file_name = Path::new(&rel_norm)
            .file_name()
            .and_then(|s| s.to_str())
            .ok_or_else(|| StorageError::Parse("invalid file name".into()))?;
        let local = sub.join(file_name);
        if local.is_file() {
            return Ok(local);
        }
        let _ = self.run(
            "get",
            &[remote.clone(), local.to_string_lossy().into_owned()],
        )?;
        if !local.is_file() {
            return Err(StorageError::MegaCmd(format!(
                "expected file after mega-get: {}",
                local.display()
            )));
        }
        Ok(local)
    }

    pub fn import_files(
        &self,
        target_rel_dir: &str,
        local_paths: &[PathBuf],
    ) -> Result<(), StorageError> {
        let dest_remote = mega_join(&self.remote_root, &normalize_rel_path(target_rel_dir)?)?;
        for src in local_paths {
            let _ = self.run(
                "put",
                &[
                    src.to_string_lossy().into_owned(),
                    dest_remote.clone(),
                ],
            )?;
        }
        Ok(())
    }
}

fn short_hash(s: &str) -> String {
    let mut h = DefaultHasher::new();
    s.hash(&mut h);
    format!("{:x}", h.finish())
}

/// Parses `mega-ls -l` style output into child nodes under `parent_rel` (normalized, may be "").
pub fn parse_mega_ls_long(stdout: &str, parent_rel: &str) -> Result<Vec<AssetNode>, StorageError> {
    let mut out = Vec::new();
    for line in stdout.lines() {
        let line = line.trim_end();
        if line.is_empty() {
            continue;
        }
        if let Some(node) = parse_mega_ls_line(line, parent_rel) {
            out.push(node);
        }
    }
    out.sort_by(|a, b| {
        a.kind
            .cmp(&b.kind)
            .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
    });
    Ok(out)
}

fn parse_mega_ls_line(line: &str, parent_rel: &str) -> Option<AssetNode> {
    let line = line.trim();
    if line.starts_with("TYPE") || line.starts_with("VERS") {
        return None;
    }
    let parts: Vec<&str> = line.split_whitespace().collect();
    if parts.len() < 2 {
        return None;
    }
    let tag = parts[0];
    let is_folder = tag.starts_with('d')
        || tag.eq_ignore_ascii_case("FOLDER")
        || tag.eq_ignore_ascii_case("DIR");
    let is_file = (tag.starts_with('-') && tag != "-")
        || tag.eq_ignore_ascii_case("FILE");
    if !is_folder && !is_file {
        return None;
    }
    let name = parts[parts.len() - 1].to_string();
    if name == "." || name == ".." {
        return None;
    }
    let kind = if is_folder {
        AssetKind::Folder
    } else {
        AssetKind::File
    };
    let size = if is_file {
        parts
            .get(1)
            .and_then(|s| s.parse::<u64>().ok())
            .or_else(|| {
                parts
                    .iter()
                    .find(|p| p.chars().all(|c| c.is_ascii_digit()))
                    .and_then(|s| s.parse::<u64>().ok())
            })
    } else {
        None
    };
    let path = if parent_rel.is_empty() {
        name.clone()
    } else {
        format!("{parent_rel}/{name}")
    };
    Some(AssetNode {
        kind,
        name,
        path,
        size,
        modified_ms: None,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_unixish_ls_long() {
        let sample = r"
drwx---     --            Wed 01 Jan 2020 10:00:00     Meshes
-rw----  1048576          Wed 01 Jan 2020 10:00:00     clip.wav
";
        let nodes = parse_mega_ls_long(sample, "").unwrap();
        assert_eq!(nodes.len(), 2);
        assert_eq!(nodes[0].name, "Meshes");
        assert_eq!(nodes[0].kind, AssetKind::Folder);
        assert_eq!(nodes[1].name, "clip.wav");
        assert_eq!(nodes[1].kind, AssetKind::File);
    }

    #[test]
    fn parses_folder_file_tags() {
        let sample = "FOLDER    -       0    foo\nFILE   123   bar.bin\n";
        let nodes = parse_mega_ls_long(sample, "a").unwrap();
        assert_eq!(nodes[0].path, "a/foo");
        assert_eq!(nodes[1].path, "a/bar.bin");
    }

    /// Run with: `MEGA_INTEGRATION=1 cargo test mega_integration_list_root -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn mega_integration_list_root() {
        if std::env::var("MEGA_INTEGRATION").ok().as_deref() != Some("1") {
            return;
        }
        let s = MegaCmdStorage::from_config(&serde_json::json!({ "rootPath": "/" })).unwrap();
        let _nodes = s.list_children("").expect("mega list_children");
    }
}
