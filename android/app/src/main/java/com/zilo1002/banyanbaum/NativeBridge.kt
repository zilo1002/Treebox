package com.zilo1002.banyanbaum

import android.app.Activity
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.MediaScannerConnection
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.documentfile.provider.DocumentFile
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.ConcurrentHashMap

/**
 * 给 WebView 的原生桥（window.BanyanbaumNative）：
 * - getItem/setItem/removeItem：关键数据存 SharedPreferences，origin 变化也丢不了
 * - saveFile：导出文件统一入口。Android 10+ 写系统「下载/Banyanbaum」(MediaStore)；
 *   Android 10 以下申请 WRITE_EXTERNAL_STORAGE 后写公共下载目录。完成回调
 *   window.__banyanbaumSaveResult(id, status, code, message)，
 *   status ∈ success|failed（无取消路径）；code: OK / ENCODE_FAILED /
 *   PERMISSION_DENIED / MEDIASTORE_INSERT_FAILED / IO_WRITE_FAILED
 * - pickFolder：ACTION_OPEN_DOCUMENT_TREE 系统文件夹选择器，递归遍历整棵 tree URI：
 *   空文件夹保留为 isDir 条目，隐藏文件（.开头）照常包含，非普通文件/符号链接跳过并记
 *   problems；逐文件捕获权限撤销/读取失败并记错误码，不中断整棵树；
 *   结果存 {entries, problems:[{path,code}]}，回调 __banyanbaumFolderPicked(id)，
 *   JS 再同步取走（getFolderPayload）。根级致命错误回调 __banyanbaumFolderError(id, code, msg)
 */
class NativeBridge(
    private val activity: Activity,
    private val webView: WebView,
) {
    companion object {
        const val REQUEST_PICK_FOLDER = 4101
        const val REQUEST_WRITE_PERMISSION = 4102
    }

    private val prefs = activity.getSharedPreferences("banyanbaum_native_store", Context.MODE_PRIVATE)
    private val folderPayloads = ConcurrentHashMap<String, String>()

    @Volatile
    private var pendingFolderId: String? = null

    private data class PendingSave(val id: String, val filename: String, val mime: String, val bytes: ByteArray)

    @Volatile
    private var pendingSave: PendingSave? = null

    @JavascriptInterface
    fun getItem(key: String): String? = try { prefs.getString(key, null) } catch (e: Exception) { null }

    @JavascriptInterface
    fun setItem(key: String, value: String) {
        try { prefs.edit().putString(key, value).apply() } catch (e: Exception) { /* 存储失败只影响持久化 */ }
    }

    @JavascriptInterface
    fun removeItem(key: String) {
        try { prefs.edit().remove(key).apply() } catch (e: Exception) { /* 忽略 */ }
    }

    @JavascriptInterface
    fun saveFile(id: String, filename: String, mime: String, base64: String) {
        Thread {
            val bytes = try {
                Base64.decode(base64, Base64.DEFAULT)
            } catch (t: Throwable) {
                callSaveResult(id, "failed", "ENCODE_FAILED", t.message ?: "decode failed")
                return@Thread
            }
            val save = PendingSave(id, filename, mime, bytes)
            if (Build.VERSION.SDK_INT < 29 && !hasWritePermission()) {
                pendingSave = save
                activity.runOnUiThread {
                    try {
                        ActivityCompat.requestPermissions(
                            activity,
                            arrayOf(android.Manifest.permission.WRITE_EXTERNAL_STORAGE),
                            REQUEST_WRITE_PERMISSION,
                        )
                    } catch (t: Throwable) {
                        pendingSave = null
                        callSaveResult(save.id, "failed", "PERMISSION_DENIED", t.message ?: "permission request failed")
                    }
                }
            } else {
                doSave(save)
            }
        }.start()
    }

    fun onWritePermissionResult(requestCode: Int, grantResults: IntArray) {
        if (requestCode != REQUEST_WRITE_PERMISSION) return
        val save = pendingSave ?: return
        pendingSave = null
        val granted = grantResults.isNotEmpty() && grantResults[0] == PackageManager.PERMISSION_GRANTED
        if (granted) {
            Thread { doSave(save) }.start()
        } else {
            callSaveResult(save.id, "failed", "PERMISSION_DENIED", "storage permission denied")
        }
    }

    private fun hasWritePermission(): Boolean =
        ContextCompat.checkSelfPermission(activity, android.Manifest.permission.WRITE_EXTERNAL_STORAGE) ==
            PackageManager.PERMISSION_GRANTED

    private fun doSave(save: PendingSave) {
        val (ok, code, message) = try {
            writeToDownloads(save.filename, save.mime, save.bytes)
        } catch (t: Throwable) {
            Triple(false, "IO_WRITE_FAILED", t.message ?: "write failed")
        }
        callSaveResult(save.id, if (ok) "success" else "failed", code, message)
    }

    private fun callSaveResult(id: String, status: String, code: String, message: String) {
        val js = "window.__banyanbaumSaveResult && window.__banyanbaumSaveResult(" +
            "\"${escapeJs(id)}\", \"${escapeJs(status)}\", \"${escapeJs(code)}\", ${JSONObject.quote(message)})"
        activity.runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    /** 返回 (成功, 错误码, 信息)；Android 10+ MediaStore，10- 公共下载目录 */
    private fun writeToDownloads(filename: String, mime: String, bytes: ByteArray): Triple<Boolean, String, String> {
        val safeName = filename.substringAfterLast('/').substringAfterLast('\\').ifBlank { "download" }
        val type = mime.ifBlank { "application/octet-stream" }
        if (Build.VERSION.SDK_INT >= 29) {
            val resolver = activity.contentResolver
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, safeName)
                put(MediaStore.Downloads.MIME_TYPE, type)
                put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Banyanbaum")
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                ?: return Triple(false, "MEDIASTORE_INSERT_FAILED", "insert returned null")
            resolver.openOutputStream(uri)?.use { out -> out.write(bytes) }
                ?: return Triple(false, "IO_WRITE_FAILED", "open output failed")
            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
            return Triple(true, "OK", "")
        }
        // Android 10 以下：权限已在 saveFile 入口申请，这里写公共下载目录
        @Suppress("DEPRECATION")
        val base = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS)
        val dir = File(base, "Banyanbaum")
        if (!dir.exists()) dir.mkdirs()
        val target = File(dir, safeName)
        FileOutputStream(target).use { it.write(bytes) }
        try { MediaScannerConnection.scanFile(activity, arrayOf(target.absolutePath), arrayOf(type), null) } catch (e: Exception) { /* 扫描失败文件仍在 */ }
        return Triple(target.exists(), if (target.exists()) "OK" else "IO_WRITE_FAILED", "")
    }

    @JavascriptInterface
    fun pickFolder(id: String) {
        pendingFolderId = id
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        activity.runOnUiThread {
            try {
                activity.startActivityForResult(intent, REQUEST_PICK_FOLDER)
            } catch (e: Exception) {
                pendingFolderId = null
                callFolderError(id, "READ_FAILED", e.message ?: "picker launch failed")
            }
        }
    }

    @JavascriptInterface
    fun getFolderPayload(id: String): String? = folderPayloads[id]

    @JavascriptInterface
    fun clearFolderPayload(id: String) {
        folderPayloads.remove(id)
    }

    fun onFolderPickResult(resultCode: Int, data: Intent?) {
        val id = pendingFolderId
        pendingFolderId = null
        if (resultCode != Activity.RESULT_OK || data?.data == null || id == null) {
            if (id != null) callFolderCancelled(id)
            return
        }
        val treeUri: Uri = data.data!!
        try {
            activity.contentResolver.takePersistableUriPermission(treeUri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        } catch (e: Exception) { /* 持久化失败不拦本次读取 */ }
        Thread {
            try {
                val root = try {
                    DocumentFile.fromTreeUri(activity, treeUri)
                } catch (e: SecurityException) {
                    callFolderError(id, "PERMISSION_REVOKED", e.message ?: "permission revoked")
                    return@Thread
                } ?: throw IllegalStateException("bad tree uri")
                val entries = JSONArray()
                val problems = JSONArray()
                val rootName = root.name ?: ""
                entries.put(JSONObject().apply {
                    put("path", rootName); put("isDir", true)
                })
                walkTree(root, rootName, entries, problems)
                val payload = JSONObject().apply {
                    put("entries", entries); put("problems", problems)
                }
                folderPayloads[id] = payload.toString()
                val js = "window.__banyanbaumFolderPicked && window.__banyanbaumFolderPicked(\"${escapeJs(id)}\")"
                activity.runOnUiThread { webView.evaluateJavascript(js, null) }
            } catch (t: Throwable) {
                activity.runOnUiThread { callFolderError(id, "READ_FAILED", t.message ?: "walk failed") }
            }
        }.start()
    }

    private fun callFolderCancelled(id: String) {
        val js = "window.__banyanbaumFolderCancelled && window.__banyanbaumFolderCancelled(\"${escapeJs(id)}\")"
        activity.runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    private fun callFolderError(id: String, code: String, message: String) {
        val js = "window.__banyanbaumFolderError && window.__banyanbaumFolderError(" +
            "\"${escapeJs(id)}\", \"${escapeJs(code)}\", ${JSONObject.quote(message)})"
        activity.runOnUiThread { webView.evaluateJavascript(js, null) }
    }

    private fun problem(problems: JSONArray, path: String, code: String) {
        problems.put(JSONObject().apply { put("path", path); put("code", code) })
    }

    private fun walkTree(dir: DocumentFile, prefix: String, entries: JSONArray, problems: JSONArray) {
        val children = try {
            dir.listFiles()
        } catch (e: SecurityException) {
            problem(problems, prefix, "PERMISSION_REVOKED"); return
        } catch (e: Exception) {
            problem(problems, prefix, "READ_FAILED"); return
        }
        for (child in children) {
            val name = child.name
            if (name == null) { problem(problems, prefix, "SKIPPED_NON_REGULAR"); continue }
            val path = if (prefix.isEmpty()) name else "$prefix/$name"
            when {
                child.isDirectory -> {
                    entries.put(JSONObject().apply { put("path", path); put("isDir", true) })
                    walkTree(child, path, entries, problems)
                }
                child.isFile -> {
                    val bytes = try {
                        activity.contentResolver.openInputStream(child.uri)?.use { it.readBytes() }
                    } catch (e: SecurityException) {
                        problem(problems, path, "PERMISSION_REVOKED"); continue
                    } catch (e: Exception) {
                        problem(problems, path, "READ_FAILED"); continue
                    }
                    if (bytes == null) { problem(problems, path, "READ_FAILED"); continue }
                    entries.put(JSONObject().apply {
                        put("path", path); put("name", name); put("isDir", false)
                        put("mime", child.type ?: ""); put("size", child.length())
                        put("data", Base64.encodeToString(bytes, Base64.NO_WRAP))
                    })
                }
                // 既非文件也非目录（符号链接/设备节点等）跳过并记码；隐藏文件是普通文件，照常包含
                else -> problem(problems, path, "SKIPPED_NON_REGULAR")
            }
        }
    }

    private fun escapeJs(s: String): String = s.replace("\\", "\\\\").replace("\"", "\\\"")
}
