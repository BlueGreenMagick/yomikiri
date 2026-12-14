package com.yoonchae.yomikiri

import android.content.Context
import android.util.Log
import uniffi.yomikiri_backend_uniffi.RustDatabase
import java.io.File

private const val TAG = "Yomikiri::RustBackend"

/**
 * Creates RustDatabase instance with proper Android storage paths
 */
fun createRustDatabase(context: Context): RustDatabase {
    Log.d(TAG, "Create database start")

    val filesDir = File(context.filesDir, "yomikiri").apply { mkdirs() }
    val dbPath = File(filesDir, "db.sql")

    val database = RustDatabase.uniffiOpen(dbPath.absolutePath)
    val dbVer = database.uniffiGetDbVersion()

    if (dbVer == 0u) {
        database.uniffiDbMigrateFrom0()
    }

    Log.d(TAG, "Create database end")
    return database
}
