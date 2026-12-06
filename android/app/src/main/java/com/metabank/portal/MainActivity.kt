package com.metabank.portal

import android.content.Context
import android.database.ContentObserver
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.util.Log
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.webkit.WebView
import android.widget.Button
import android.widget.ImageView
import android.widget.TextView
import androidx.activity.OnBackPressedCallback
import androidx.core.net.toUri
import com.getcapacitor.BridgeActivity
import com.getcapacitor.CapConfig

class MainActivity : BridgeActivity() {
    private lateinit var connectivityManager: ConnectivityManager
    private lateinit var networkCallback: ConnectivityManager.NetworkCallback
    private lateinit var offlineView: View
    private var networkCallbackRegistered = false

    private var debuggingObserverRegistered = false
    private val debuggingObserver = object : ContentObserver(Handler(Looper.getMainLooper())) {
        override fun onChange(selfChange: Boolean) {
            if (::offlineView.isInitialized) {
                updateConnectivity(retryRequested = false)
            }
        }
    }

    // Delay the entire bridge: a blocked launch must not execute remote portal code.
    override fun load() {
        config = CapConfig.loadDefault(this)
        if (!isUsbDebuggingBlocked()) {
            super.load()
            WebView.setWebContentsDebuggingEnabled(
                config.getPluginConfiguration("NativeSecurity").getBoolean("developmentMode", false)
            )
        }
    }

    private fun isUsbDebuggingBlocked(): Boolean {
        val developmentMode = config.getPluginConfiguration("NativeSecurity")
            .getBoolean("developmentMode", false)
        return !developmentMode && Settings.Global.getInt(
            contentResolver, Settings.Global.ADB_ENABLED, 0
        ) != 0
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        Log.d("MetaBank", "Registering AppUILibraryPlugin")
        registerPlugin(AppUILibraryPlugin::class.java)
        registerPlugin(TeyfReceiptPlugin::class.java)
        registerPlugin(WidgetSecureStoragePlugin::class.java)
        super.onCreate(savedInstanceState)

        connectivityManager = getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
        installOfflineView()
        installBackNavigation()
        contentResolver.registerContentObserver(
            Settings.Global.getUriFor(Settings.Global.ADB_ENABLED), false, debuggingObserver
        )
        debuggingObserverRegistered = true
        registerNetworkCallback()
        updateConnectivity(retryRequested = false)
    }

    override fun onResume() {
        super.onResume()
        if (::offlineView.isInitialized) {
            updateConnectivity(retryRequested = false)
        }
    }

    override fun onDestroy() {
        if (networkCallbackRegistered) {
            connectivityManager.unregisterNetworkCallback(networkCallback)
            networkCallbackRegistered = false
        }
        if (debuggingObserverRegistered) {
            contentResolver.unregisterContentObserver(debuggingObserver)
            debuggingObserverRegistered = false
        }
        super.onDestroy()
    }

    private fun installOfflineView() {
        val content = findViewById<ViewGroup>(android.R.id.content)
        offlineView = LayoutInflater.from(this).inflate(R.layout.native_offline, content, false)
        val retryButton = offlineView.findViewById<Button>(R.id.native_offline_retry)
        retryButton.setOnClickListener { updateConnectivity(retryRequested = true) }
        content.addView(offlineView)
        offlineView.visibility = View.GONE
    }

    private fun installBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val webView = bridge?.webView
                if (webView == null || !webView.canGoBack() || backTouchesAuthentication(webView)) {
                    finishAndRemoveTask()
                } else if (offlineView.visibility != View.VISIBLE) {
                    webView.goBack()
                }
            }
        })
    }

    private fun backTouchesAuthentication(webView: WebView): Boolean {
        val history = webView.copyBackForwardList()
        val previousUrl = if (history.currentIndex > 0) {
            history.getItemAtIndex(history.currentIndex - 1)?.url
        } else {
            null
        }
        return isAuthenticationPage(history.currentItem?.url) || isAuthenticationPage(previousUrl)
    }

    private fun isAuthenticationPage(url: String?): Boolean {
        val segments = url?.toUri()?.pathSegments
        return segments?.size == 3 && segments[2] in setOf(
            "intro", "login", "register", "otp", "forgot-password", "session-unavailable"
        )
    }

    private fun registerNetworkCallback() {
        networkCallback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                runOnUiThread { updateConnectivity(retryRequested = false) }
            }

            override fun onCapabilitiesChanged(
                network: Network,
                networkCapabilities: NetworkCapabilities,
            ) {
                runOnUiThread { updateConnectivity(retryRequested = false) }
            }

            override fun onLost(network: Network) {
                runOnUiThread { updateConnectivity(retryRequested = false) }
            }
        }

        connectivityManager.registerDefaultNetworkCallback(networkCallback)
        networkCallbackRegistered = true
    }

    private fun updateConnectivity(retryRequested: Boolean) {
        val debuggingBlocked = isUsbDebuggingBlocked()
        val hasInternet = hasValidatedInternet()
        val wasBlocked = offlineView.visibility == View.VISIBLE
        val showError = debuggingBlocked || !hasInternet

        offlineView.findViewById<TextView>(R.id.native_offline_title).setText(
            if (debuggingBlocked) R.string.debugging_title else R.string.offline_title
        )
        offlineView.findViewById<TextView>(R.id.native_offline_message).setText(
            if (debuggingBlocked) R.string.debugging_message else R.string.offline_message
        )
        offlineView.findViewById<TextView>(R.id.native_offline_hint).setText(
            if (debuggingBlocked) R.string.debugging_hint else R.string.offline_hint
        )
        offlineView.findViewById<ImageView>(R.id.native_offline_icon).setImageResource(
            if (debuggingBlocked) R.drawable.ic_debugging_blocked else R.drawable.ic_offline
        )
        offlineView.visibility = if (showError) View.VISIBLE else View.GONE
        offlineView.bringToFront()

        val hadBridge = bridge != null
        if (!debuggingBlocked && !hadBridge) {
            load()
        }
        val webView: WebView? = bridge?.webView
        webView?.visibility = if (showError) View.INVISIBLE else View.VISIBLE
        webView?.importantForAccessibility = if (showError) {
            View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS
        } else {
            View.IMPORTANT_FOR_ACCESSIBILITY_AUTO
        }
        if (debuggingBlocked) {
            webView?.stopLoading()
            webView?.onPause()
        } else if (hasInternet) {
            webView?.onResume()
            if (hadBridge && (wasBlocked || retryRequested)) {
                webView?.reload()
            }
        }
    }

    private fun hasValidatedInternet(): Boolean {
        val activeNetwork = connectivityManager.activeNetwork
        val capabilities = connectivityManager.getNetworkCapabilities(activeNetwork)

        return capabilities != null &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }
}
