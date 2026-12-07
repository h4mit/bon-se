package com.bon3.portal

import android.webkit.WebView
import androidx.activity.OnBackPressedCallback
import androidx.core.net.toUri

internal fun MainActivity.installBackNavigation(isOfflineVisible: () -> Boolean) {
    onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
        override fun handleOnBackPressed() {
            val webView = bridge?.webView
            if (webView == null || !webView.canGoBack() || backTouchesAuthentication(webView)) {
                finishAndRemoveTask()
            } else if (!isOfflineVisible()) {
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
