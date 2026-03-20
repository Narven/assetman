use serde::{Deserialize, Serialize};
use serde_json::json;
use std::sync::Mutex;
use tauri::State;
use uuid::Uuid;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;

use crate::cache;
use crate::db;
use crate::storage::{Backend, CommandError, StorageRecord};

pub struct AppState {
    pub db: Mutex<rusqlite::Connection>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateMegaStoragePayload {
    pub display_name: String,
    pub root_path: String,
    pub mega_cmd_prefix: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateLocalStoragePayload {
    pub display_name: String,
    pub root_path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ListFolderPayload {
    pub storage_id: String,
    pub folder_path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MaterializePayload {
    pub storage_id: String,
    pub file_path: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MaterializeResult {
    pub local_path: String,
    pub preview_data_url: Option<String>,
}

fn image_mime_for_path(path: &str) -> Option<&'static str> {
    let ext = std::path::Path::new(path)
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "png" => Some("image/png"),
        "jpg" => Some("image/jpeg"),
        "jpeg" => Some("image/jpeg"),
        "gif" => Some("image/gif"),
        "webp" => Some("image/webp"),
        _ => None,
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportFilesPayload {
    pub storage_id: String,
    pub target_folder_path: String,
    pub local_paths: Vec<String>,
}

#[tauri::command]
pub fn list_storages(state: State<AppState>) -> Result<Vec<StorageRecord>, CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    let rows = db::list_storages(&conn)?;
    rows
        .into_iter()
        .map(StorageRecord::from_row)
        .collect::<Result<Vec<_>, _>>()
        .map_err(Into::into)
}

#[tauri::command]
pub fn create_mega_storage(
    state: State<AppState>,
    payload: CreateMegaStoragePayload,
) -> Result<StorageRecord, CommandError> {
    let id = Uuid::new_v4().to_string();
    let mut config = json!({
        "rootPath": payload.root_path,
    });
    if let Some(p) = payload.mega_cmd_prefix {
        config
            .as_object_mut()
            .unwrap()
            .insert("megaCmdPrefix".into(), json!(p));
    }
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    db::insert_storage(&conn, &id, "mega", &payload.display_name, &config)?;
    let row = db::get_storage(&conn, &id)?
        .ok_or_else(|| CommandError {
            code: "db".into(),
            message: "inserted row missing".into(),
        })?;
    StorageRecord::from_row(row).map_err(Into::into)
}

#[tauri::command]
pub fn create_local_storage(
    state: State<AppState>,
    payload: CreateLocalStoragePayload,
) -> Result<StorageRecord, CommandError> {
    let id = Uuid::new_v4().to_string();
    let config = json!({ "rootPath": payload.root_path });
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    db::insert_storage(&conn, &id, "local", &payload.display_name, &config)?;
    let row = db::get_storage(&conn, &id)?
        .ok_or_else(|| CommandError {
            code: "db".into(),
            message: "inserted row missing".into(),
        })?;
    StorageRecord::from_row(row).map_err(Into::into)
}

#[tauri::command]
pub fn delete_storage(
    state: State<AppState>,
    storage_id: String,
) -> Result<(), CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    if let Some(active) = db::get_kv(&conn, "active_storage_id")? {
        if active == storage_id {
            db::set_kv(&conn, "active_storage_id", "")?;
        }
    }
    db::delete_storage(&conn, &storage_id)?;
    Ok(())
}

#[tauri::command]
pub fn set_active_storage(
    state: State<AppState>,
    storage_id: Option<String>,
) -> Result<(), CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    match storage_id {
        Some(id) if !id.is_empty() => db::set_kv(&conn, "active_storage_id", &id),
        _ => db::set_kv(&conn, "active_storage_id", ""),
    }?;
    Ok(())
}

#[tauri::command]
pub fn get_active_storage_id(state: State<AppState>) -> Result<Option<String>, CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    let v = db::get_kv(&conn, "active_storage_id")?;
    Ok(v.filter(|s| !s.is_empty()))
}

#[tauri::command]
pub fn list_folder(
    state: State<AppState>,
    payload: ListFolderPayload,
) -> Result<Vec<crate::storage::AssetNode>, CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    let row = db::get_storage(&conn, &payload.storage_id)?
        .ok_or_else(|| CommandError {
            code: "not_found".into(),
            message: "storage not found".into(),
        })?;
    let backend = Backend::from_row(&row).map_err(CommandError::from)?;
    backend
        .list_children(&payload.folder_path)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn materialize_for_drag(
    app: tauri::AppHandle,
    state: State<AppState>,
    payload: MaterializePayload,
) -> Result<MaterializeResult, CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    let row = db::get_storage(&conn, &payload.storage_id)?
        .ok_or_else(|| CommandError {
            code: "not_found".into(),
            message: "storage not found".into(),
        })?;
    let backend = Backend::from_row(&row).map_err(CommandError::from)?;
    let cache_dir = cache::files_cache_root(&app, &payload.storage_id)?;
    let path = backend
        .materialize_file(&payload.file_path, &cache_dir)
        .map_err(CommandError::from)?;

    let preview_data_url = image_mime_for_path(&payload.file_path).and_then(|mime| {
        let bytes = std::fs::read(&path).ok()?;
        let b64 = BASE64_STANDARD.encode(bytes);
        Some(format!("data:{mime};base64,{b64}"))
    });

    Ok(MaterializeResult {
        local_path: path.to_string_lossy().into_owned(),
        preview_data_url,
    })
}

#[tauri::command]
pub fn import_files(
    state: State<AppState>,
    payload: ImportFilesPayload,
) -> Result<(), CommandError> {
    let conn = state.db.lock().map_err(|_| CommandError {
        code: "lock".into(),
        message: "database lock poisoned".into(),
    })?;
    let row = db::get_storage(&conn, &payload.storage_id)?
        .ok_or_else(|| CommandError {
            code: "not_found".into(),
            message: "storage not found".into(),
        })?;
    let backend = Backend::from_row(&row).map_err(CommandError::from)?;
    let paths: Vec<std::path::PathBuf> = payload
        .local_paths
        .iter()
        .map(std::path::PathBuf::from)
        .collect();
    backend
        .import_files(&payload.target_folder_path, &paths)
        .map_err(CommandError::from)
}
