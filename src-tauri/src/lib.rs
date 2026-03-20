mod cache;
mod commands;
mod db;
mod storage;

use commands::AppState;
use std::sync::Mutex;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_dir = app
                .path()
                .app_data_dir()
                .map_err(|e| format!("app_data_dir: {e}"))?;
            std::fs::create_dir_all(&app_dir).map_err(|e| format!("create app dir: {e}"))?;
            let db_path = app_dir.join("assetman.db");
            let conn = db::open(&db_path).map_err(|e| format!("open db: {e}"))?;
            app.manage(AppState {
                db: Mutex::new(conn),
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::list_storages,
            commands::create_mega_storage,
            commands::create_local_storage,
            commands::delete_storage,
            commands::set_active_storage,
            commands::get_active_storage_id,
            commands::list_folder,
            commands::materialize_for_drag,
            commands::import_files,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
