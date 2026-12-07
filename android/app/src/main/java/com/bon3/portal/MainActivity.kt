package com.bon3.portal

import android.database.ContentObserver
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.webkit.WebView
import com.getcapacitor.BridgeActivity
import com.getcapacitor.CapConfig

class MainActivity : BridgeActivity() {
    private lateinit var network: NativeNetworkMonitor
    private lateinit var offlineView: NativeOfflineView
    private val main = Handler(Looper.getMainLooper())
    private var usbBlockedAtCreation = false
    private var recreatingForUsb = false
    private var documentFailure: NativeDocumentFailure? = null
    private var retrying = false
    private var webClient: NativeWebViewClient? = null
    private val debuggingObserver = object : ContentObserver(main) {
        override fun onChange(selfChange: Boolean) {
            updateConnectivity(retryRequested = false)
        }
    }

    override fun load() {
        config = CapConfig.loadDefault(this)
        usbBlockedAtCreation = isUsbDebuggingBlocked()
        if (!usbBlockedAtCreation) {
            super.load()
            WebView.setWebContentsDebuggingEnabled(
                config.getPluginConfiguration("NativeSecurity").getBoolean("developmentMode", false)
            )
            bridge?.let {
                val client = NativeWebViewClient(it, ::onMainDocumentFailure, ::onPortalReady)
                webClient = client
                it.setWebViewClient(client)
                client.observeInitialLoad()
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(AppUILibraryPlugin::class.java)
        registerPlugin(Bon3ReceiptPlugin::class.java)
        registerPlugin(WidgetSecureStoragePlugin::class.java)
        super.onCreate(savedInstanceState)

        offlineView = NativeOfflineView(findViewById(android.R.id.content)) { updateConnectivity(retryRequested = true) }
        installBackNavigation { offlineView.isVisible }
        network = NativeNetworkMonitor(this) { updateConnectivity(retryRequested = false) }
        contentResolver.registerContentObserver(
            Settings.Global.getUriFor(Settings.Global.ADB_ENABLED), false, debuggingObserver
        )
        updateConnectivity(retryRequested = false)
    }

    override fun onResume() {
        super.onResume()
        if (::network.isInitialized) {
            updateConnectivity(retryRequested = false)
        }
    }

    override fun onDestroy() {
        webClient?.stop()
        retrying = false
        if (::network.isInitialized) {
            network.close()
            contentResolver.unregisterContentObserver(debuggingObserver)
        }
        super.onDestroy()
    }

    private fun isUsbDebuggingBlocked(): Boolean {
        val developmentMode = config.getPluginConfiguration("NativeSecurity")
            .getBoolean("developmentMode", false)
        return !developmentMode && Settings.Global.getInt(
            contentResolver, Settings.Global.ADB_ENABLED, 0
        ) != 0
    }

    internal fun updateConnectivity(retryRequested: Boolean, debugging: Boolean = isUsbDebuggingBlocked()) {
        if (isDestroyed || isFinishing || recreatingForUsb) return
        val online = network.hasValidatedInternet()
        if (debugging != usbBlockedAtCreation) {
            recreatingForUsb = true
            if (debugging) {
                webClient?.stop()
                render(true, online)
            }
            recreate()
            return
        }
        val wasOffline = offlineView.isVisible
        if (debugging || !online) {
            webClient?.stop()
            if (retrying) {
                bridge?.webView?.stopLoading()
                retrying = false
            }
        } else if (!retrying && (retryRequested || (wasOffline && documentFailure == null))) {
            if (documentFailure != null) {
                retrying = true
                webClient?.observeInitialLoad()
            }
            bridge?.reload()
        }
        render(debugging, online)
    }

    private fun onMainDocumentFailure(failure: NativeDocumentFailure) {
        if (!isDestroyed && ::network.isInitialized) {
            retrying = false
            documentFailure = failure
            render(isUsbDebuggingBlocked(), network.hasValidatedInternet())
        }
    }

    private fun onPortalReady() {
        if (!isDestroyed && ::network.isInitialized) {
            retrying = false
            documentFailure = null
            offlineView.portalReady()
            render(isUsbDebuggingBlocked(), network.hasValidatedInternet())
        }
    }

    private fun render(debugging: Boolean, online: Boolean) {
        offlineView.render(debugging, !online, documentFailure, retrying)
        bridge?.webView?.apply {
            visibility = if (offlineView.isVisible) View.INVISIBLE else View.VISIBLE
            importantForAccessibility = if (offlineView.coversPortal) {
                View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
            } else {
                View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
            }
            if (debugging) {
                stopLoading()
                onPause()
            } else if (online) {
                onResume()
            }
        }
    }
}
