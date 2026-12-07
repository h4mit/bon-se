package com.bon3.portal

import android.app.Activity
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.os.Build

internal class NativeNetworkMonitor(private val activity: Activity, private val changed: () -> Unit) {
    private val manager = requireNotNull(activity.getSystemService(ConnectivityManager::class.java))
    private var validated = isValidated(manager.getNetworkCapabilities(manager.activeNetwork))
    private val callback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                activity.runOnUiThread { update(isValidated(manager.getNetworkCapabilities(network))) }
            }
        }

        override fun onCapabilitiesChanged(network: Network, capabilities: NetworkCapabilities) {
            activity.runOnUiThread { update(isValidated(capabilities)) }
        }

        override fun onLost(network: Network) {
            activity.runOnUiThread { update(false) }
        }
    }

    init {
        manager.registerDefaultNetworkCallback(callback)
    }

    fun close() {
        manager.unregisterNetworkCallback(callback)
    }

    fun hasValidatedInternet(): Boolean = validated

    private fun update(value: Boolean) {
        if (validated != value) {
            validated = value
            changed()
        }
    }

    private fun isValidated(capabilities: NetworkCapabilities?): Boolean =
        capabilities != null &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
}
