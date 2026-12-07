package com.bon3.portal

import android.app.Activity
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities

internal class NativeNetworkMonitor(activity: Activity, changed: () -> Unit) {
    private val manager = requireNotNull(activity.getSystemService(ConnectivityManager::class.java))
    private val callback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            activity.runOnUiThread { changed() }
        }

        override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
            activity.runOnUiThread { changed() }
        }

        override fun onLost(network: Network) {
            activity.runOnUiThread { changed() }
        }
    }

    init {
        manager.registerDefaultNetworkCallback(callback)
    }

    fun close() {
        manager.unregisterNetworkCallback(callback)
    }

    fun hasValidatedInternet(): Boolean {
        val capabilities = manager.getNetworkCapabilities(manager.activeNetwork)
        return capabilities != null &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }
}
