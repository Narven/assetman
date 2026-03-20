mod migrations;

#[cfg(test)]
mod tests;

use rusqlite::{params, Connection, OptionalExtension};
use serde_json::Value;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

pub use migrations::apply as run_migrations;

#[derive(Debug, Clone)]
pub struct StorageRow {
    pub id: String,
    pub kind: String,
    pub display_name: String,
    pub config_json: String,
    pub created_at: i64,
}

/// Opens (or creates) the DB at `path`. Parent directory must already exist.
pub fn open(path: &Path) -> rusqlite::Result<Connection> {
    let conn = Connection::open(path)?;
    run_migrations(&conn)?;
    Ok(conn)
}

fn now_secs() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs() as i64)
        .unwrap_or(0)
}

pub fn insert_storage(
    conn: &Connection,
    id: &str,
    kind: &str,
    display_name: &str,
    config: &Value,
) -> rusqlite::Result<()> {
    let config_json = serde_json::to_string(config).map_err(|e| {
        rusqlite::Error::ToSqlConversionFailure(Box::new(e) as Box<dyn std::error::Error + Send + Sync>)
    })?;
    conn.execute(
        "INSERT INTO storages (id, kind, display_name, config_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, kind, display_name, config_json, now_secs()],
    )?;
    Ok(())
}

pub fn delete_storage(conn: &Connection, id: &str) -> rusqlite::Result<usize> {
    conn.execute("DELETE FROM storages WHERE id = ?1", params![id])
}

pub fn list_storages(conn: &Connection) -> rusqlite::Result<Vec<StorageRow>> {
    let mut stmt = conn.prepare(
        "SELECT id, kind, display_name, config_json, created_at FROM storages ORDER BY display_name COLLATE NOCASE",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(StorageRow {
            id: r.get(0)?,
            kind: r.get(1)?,
            display_name: r.get(2)?,
            config_json: r.get(3)?,
            created_at: r.get(4)?,
        })
    })?;
    rows.collect()
}

pub fn get_storage(conn: &Connection, id: &str) -> rusqlite::Result<Option<StorageRow>> {
    let mut stmt = conn.prepare(
        "SELECT id, kind, display_name, config_json, created_at FROM storages WHERE id = ?1",
    )?;
    stmt.query_row(params![id], |r| {
        Ok(StorageRow {
            id: r.get(0)?,
            kind: r.get(1)?,
            display_name: r.get(2)?,
            config_json: r.get(3)?,
            created_at: r.get(4)?,
        })
    })
    .optional()
}

pub fn set_kv(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO app_kv (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
        params![key, value],
    )?;
    Ok(())
}

pub fn get_kv(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    let mut stmt = conn.prepare("SELECT value FROM app_kv WHERE key = ?1")?;
    stmt.query_row(params![key], |r| r.get(0)).optional()
}
