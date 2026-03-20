use super::error::StorageError;
use super::paths::{fs_jail, normalize_rel_path};
use super::{AssetKind, AssetNode};
use serde_json::Value;
use std::fs;
use std::path::PathBuf;

pub struct LocalStorage {
    root: PathBuf,
}

impl LocalStorage {
    pub fn from_config(config: &Value) -> Result<Self, StorageError> {
        let root_str = config
            .get("rootPath")
            .or_else(|| config.get("root_path"))
            .and_then(|x| x.as_str())
            .ok_or_else(|| StorageError::Other("local storage requires rootPath".into()))?;
        let root = PathBuf::from(root_str);
        let root = root.canonicalize().map_err(StorageError::Io)?;
        Ok(Self { root })
    }

    fn child_rel_path(parent_norm: &str, name: &str) -> String {
        if parent_norm.is_empty() {
            name.to_string()
        } else {
            format!("{parent_norm}/{name}")
        }
    }

    pub fn list_children(&self, parent_rel: &str) -> Result<Vec<AssetNode>, StorageError> {
        let parent_norm = normalize_rel_path(parent_rel)?;
        let dir = if parent_norm.is_empty() {
            self.root.clone()
        } else {
            fs_jail(&self.root, &parent_norm)?
        };
        let mut out = Vec::new();
        for entry in fs::read_dir(&dir).map_err(StorageError::Io)? {
            let entry = entry.map_err(StorageError::Io)?;
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            let path = Self::child_rel_path(&parent_norm, &name);
            let meta = entry.metadata().map_err(StorageError::Io)?;
            let kind = if meta.is_dir() {
                AssetKind::Folder
            } else {
                AssetKind::File
            };
            let size = if meta.is_file() {
                Some(meta.len())
            } else {
                None
            };
            let modified_ms = meta
                .modified()
                .ok()
                .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
                .map(|d| d.as_millis() as i64);
            out.push(AssetNode {
                kind,
                name,
                path,
                size,
                modified_ms,
            });
        }
        out.sort_by(|a, b| {
            a.kind
                .cmp(&b.kind)
                .then_with(|| a.name.to_lowercase().cmp(&b.name.to_lowercase()))
        });
        Ok(out)
    }

    pub fn materialize_file(&self, rel_file: &str) -> Result<PathBuf, StorageError> {
        let p = fs_jail(&self.root, rel_file)?;
        if !p.is_file() {
            return Err(StorageError::NotFound(format!(
                "not a file: {}",
                p.display()
            )));
        }
        Ok(p)
    }

    fn ensure_dest_dir(&self, target_rel_dir: &str) -> Result<PathBuf, StorageError> {
        let rel = normalize_rel_path(target_rel_dir)?;
        let dest = if rel.is_empty() {
            self.root.clone()
        } else {
            self.root.join(&rel)
        };
        let root_canon = self.root.canonicalize().map_err(StorageError::Io)?;
        fs::create_dir_all(&dest).map_err(StorageError::Io)?;
        let dest_canon = dest.canonicalize().map_err(StorageError::Io)?;
        if !dest_canon.starts_with(&root_canon) {
            return Err(StorageError::RootViolation);
        }
        Ok(dest_canon)
    }

    pub fn import_files(
        &self,
        target_rel_dir: &str,
        local_paths: &[PathBuf],
    ) -> Result<(), StorageError> {
        let dest_dir = self.ensure_dest_dir(target_rel_dir)?;
        for src in local_paths {
            let name = src
                .file_name()
                .ok_or_else(|| StorageError::Other("invalid source path".into()))?;
            let dst = dest_dir.join(name);
            fs::copy(src, &dst).map_err(StorageError::Io)?;
        }
        Ok(())
    }
}
