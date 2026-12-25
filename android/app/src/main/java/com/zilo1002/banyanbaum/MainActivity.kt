package com.zilo1002.banyanbaum

import android.os.Bundle
import androidx.activity.OnBackPressedCallback
import com.getcapacitor.BridgeActivity

/**
 * Banyanbaum 的 Kotlin 壳（由原 Java MainActivity 转换而来）。
 * 系统返回键交给 WebView 历史：有上一页就回上一页，没有才退出应用，
 * 避免在工具页按返回直接把整个应用关掉（路由为 hash 历史，与 WebView 历史一一对应）。
 */
class MainActivity : BridgeActivity() {
    private var nativeBridge: NativeBridge? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // 原生桥：存储 / 下载保存 / 文件夹选择（见 NativeBridge.kt）
        val webView = bridge?.webView
        if (webView != null) {
            val nb = NativeBridge(this, webView)
            nativeBridge = nb
            webView.addJavascriptInterface(nb, "BanyanbaumNative")
        }
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = this@MainActivity.bridge?.webView
                if (webView != null && webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    this@MainActivity.onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        nativeBridge?.onWritePermissionResult(requestCode, grantResults)
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: android.content.Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == NativeBridge.REQUEST_PICK_FOLDER) {
            nativeBridge?.onFolderPickResult(resultCode, data)
        }
    }
}
