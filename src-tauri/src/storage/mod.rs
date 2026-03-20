mod error;
mod local;
mod mega;
mod paths;

pub use error::{CommandError, StorageError};
pub use local::LocalStorage;
pub use mega::MegaCmdStorage;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::{Path, PathBuf};

use crate::db::StorageRow;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssetNode {
    pub kind: AssetKind,
    pub name: String,
    /// Path relative to storage root (posix-style, no leading slash).
    pub path: String,
    pub size: Option<u64>,
    pub modified_ms: Option<i64>,
}

#[derive(
    Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Serialize, Deserialize,
)]
#[serde(rename_all = "lowercase")]
pub enum AssetKind {
    Folder,
    File,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StorageRecord {
    pub id: String,
    pub kind: String,
    pub display_name: String,
    pub config: Value,
    pub created_at: i64,
}

impl StorageRecord {
    pub fn from_row(row: StorageRow) -> Result<Self, serde_json::Error> {
        let config: Value = serde_json::from_str(&row.config_json)?;
        Ok(Self {
            id: row.id,
            kind: row.kind,
            display_name: row.display_name,
            config,
            created_at: row.created_at,
        })
    }
}

pub enum Backend {
    Local(LocalStorage),
    Mega(MegaCmdStorage),
}

impl Backend {
    pub fn from_row(row: &StorageRow) -> Result<Self, StorageError> {
        let config: Value = serde_json::from_str(&row.config_json)
            .map_err(|e| StorageError::Parse(e.to_string()))?;
        match row.kind.as_str() {
            "local" => Ok(Backend::Local(LocalStorage::from_config(&config)?)),
            "mega" => Ok(Backend::Mega(MegaCmdStorage::from_config(&config)?)),
            other => Err(StorageError::Other(format!("unknown storage kind: {other}"))),
        }
    }

    pub fn list_children(&self, parent_rel: &str) -> Result<Vec<AssetNode>, StorageError> {
        match self {
            Backend::Local(s) => s.list_children(parent_rel),
            Backend::Mega(s) => s.list_children(parent_rel),
        }
    }

    pub fn materialize_file(
        &self,
        rel_file: &str,
        cache_dir: &Path,
    ) -> Result<PathBuf, StorageError> {
        match self {
            Backend::Local(s) => s.materialize_file(rel_file),
            Backend::Mega(s) => s.materialize_file(rel_file, cache_dir),
        }
    }

    pub fn import_files(
        &self,
        target_rel_dir: &str,
        local_paths: &[PathBuf],
    ) -> Result<(), StorageError> {
        match self {
            Backend::Local(s) => s.import_files(target_rel_dir, local_paths),
            Backend::Mega(s) => s.import_files(target_rel_dir, local_paths),
        }
    }
}
