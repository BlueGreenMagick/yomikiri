use anyhow::Result;
use rusqlite::Connection;

use crate::error::{FFIResult, ToUniFFIResult};

use super::{ConnectionTrait, RustDatabase};

#[uniffi::export]
impl RustDatabase {
    pub fn uniffi_get_db_version(&self) -> FFIResult<u32> {
        get_db_version(&self.conn()).uniffi()
    }

    pub fn uniffi_db_migrate_from_0(&self) -> FFIResult<()> {
        self.db_migrate_from_0().uniffi()
    }
}

impl RustDatabase {
    fn db_migrate_from_0(&self) -> Result<()> {
        let mut conn = self.conn();
        let tx = conn.transaction()?;
        tx.execute_batch(include_str!("sql/db_migrate_from_0_to_1.sql"))?;
        tx.pragma_update(None, "user_version", 1)?;
        tx.commit()?;
        Ok(())
    }
}

fn get_db_version(db: &Connection) -> Result<u32> {
    db.sql("SELECT user_version FROM pragma_user_version")?
        .query_row([], |r| r.get(0))
        .map_err(Into::into)
}
