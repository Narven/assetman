use std::path::PathBuf;

use tauri::AppHandle;
use tauri::Manager;

use crate::storage::CommandError;

pub fn files_cache_root(app: &AppHandle, storage_id: &str) -> Result<PathBuf, CommandError> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| CommandError {
            code: "path".into(),
            message: e.to_string(),
        })?
        .join("cache")
        .join("files")
        .join(storage_id);
    std::fs::create_dir_all(&dir).map_err(|e| CommandError {
        code: "io".into(),
        message: e.to_string(),
    })?;
    Ok(dir)
}
