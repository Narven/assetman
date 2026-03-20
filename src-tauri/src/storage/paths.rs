use super::error::StorageError;

/// Normalizes a user/API relative path: no leading slash, no `..` segments, no backslashes.
pub fn normalize_rel_path(rel: &str) -> Result<String, StorageError> {
    let s = rel.trim().replace('\\', "/");
    if s.is_empty() {
        return Ok(String::new());
    }
    let mut parts: Vec<&str> = Vec::new();
    for seg in s.split('/') {
        if seg.is_empty() || seg == "." {
            continue;
        }
        if seg == ".." {
            return Err(StorageError::RootViolation);
        }
        parts.push(seg);
    }
    Ok(parts.join("/"))
}

/// Ensures `rel` is under `root` when joined on the filesystem (canonical check).
pub fn fs_jail(root: &std::path::Path, rel: &str) -> Result<std::path::PathBuf, StorageError> {
    let rel_norm = normalize_rel_path(rel)?;
    let joined = root.join(&rel_norm);
    let root_canon = root.canonicalize().map_err(StorageError::Io)?;
    let joined_canon = joined.canonicalize().map_err(|_| {
        StorageError::NotFound(format!("path does not exist: {}", joined.display()))
    })?;
    if !joined_canon.starts_with(&root_canon) {
        return Err(StorageError::RootViolation);
    }
    Ok(joined_canon)
}

/// Join remote MEGA path segments (leading `/` on root only).
pub fn mega_join(remote_root: &str, rel: &str) -> Result<String, StorageError> {
    let rel_norm = normalize_rel_path(rel)?;
    let root = remote_root.trim().replace('\\', "/");
    let root = root.trim_end_matches('/').to_string();
    if root.is_empty() {
        return Err(StorageError::Other("empty mega root".into()));
    }
    let full = if rel_norm.is_empty() {
        if root.starts_with('/') {
            root
        } else {
            format!("/{}", root)
        }
    } else if root.starts_with('/') {
        format!("{}/{}", root, rel_norm)
    } else {
        format!("/{}/{}", root, rel_norm)
    };
    Ok(full)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_rejects_dotdot() {
        assert!(normalize_rel_path("../x").is_err());
        assert!(normalize_rel_path("a/../b").is_err());
    }

    #[test]
    fn normalize_empty() {
        assert_eq!(normalize_rel_path("").unwrap(), "");
        assert_eq!(normalize_rel_path("  ").unwrap(), "");
    }

    #[test]
    fn mega_join_basic() {
        assert_eq!(mega_join("/Assets", "").unwrap(), "/Assets");
        assert_eq!(mega_join("/Assets", "tex").unwrap(), "/Assets/tex");
        assert_eq!(mega_join("Assets", "tex").unwrap(), "/Assets/tex");
    }
}
