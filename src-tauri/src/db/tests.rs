use rusqlite::Connection;

use super::migrations;

#[test]
fn migrations_apply_on_memory_db() {
    let conn = Connection::open_in_memory().unwrap();
    migrations::apply(&conn).unwrap();
    let n: i64 = conn
        .query_row(
            "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name='storages'",
            [],
            |r| r.get(0),
        )
        .unwrap();
    assert_eq!(n, 1);
}
