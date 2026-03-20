use serde::Serialize;
use thiserror::Error;

#[derive(Debug, Error)]
#[allow(dead_code)] // reserved for future adapters (auth, timeouts)
pub enum StorageError {
    #[error("not found: {0}")]
    NotFound(String),
    #[error("authentication failed: {0}")]
    Auth(String),
    #[error("operation timed out")]
    Timeout,
    #[error("parse error: {0}")]
    Parse(String),
    #[error("path escapes configured root")]
    RootViolation,
    #[error("io error: {0}")]
    Io(#[from] std::io::Error),
    #[error("mega command failed: {0}")]
    MegaCmd(String),
    #[error("{0}")]
    Other(String),
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CommandError {
    pub code: String,
    pub message: String,
}

impl From<StorageError> for CommandError {
    fn from(e: StorageError) -> Self {
        let message = e.to_string();
        let code = match &e {
            StorageError::NotFound(_) => "not_found",
            StorageError::Auth(_) => "auth",
            StorageError::Timeout => "timeout",
            StorageError::Parse(_) => "parse",
            StorageError::RootViolation => "root_violation",
            StorageError::Io(_) => "io",
            StorageError::MegaCmd(_) => "mega_cmd",
            StorageError::Other(_) => "other",
        };
        CommandError {
            code: code.to_string(),
            message,
        }
    }
}

impl From<rusqlite::Error> for CommandError {
    fn from(e: rusqlite::Error) -> Self {
        CommandError {
            code: "db".into(),
            message: e.to_string(),
        }
    }
}

impl From<serde_json::Error> for CommandError {
    fn from(e: serde_json::Error) -> Self {
        CommandError {
            code: "json".into(),
            message: e.to_string(),
        }
    }
}
