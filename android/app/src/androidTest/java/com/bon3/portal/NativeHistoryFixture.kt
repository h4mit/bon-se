package com.bon3.portal

import android.view.View
import android.os.SystemClock
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.action.ViewActions.click
import androidx.test.espresso.matcher.ViewMatchers.withId
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertTrue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

internal fun loadHistoryFixture(activity: MainActivity, webView: WebView) {
    val instrumentation = InstrumentationRegistry.getInstrumentation()
    val loaded = CountDownLatch(1)
    val url = "https://native-back.test/"
    instrumentation.runOnMainSync {
        webView.stopLoading()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, request: WebResourceRequest): WebResourceResponse? {
                if (request.url.toString() != url) return null
                val body = "<html><body>Back navigation fixture</body></html>".byteInputStream()
                return WebResourceResponse("text/html", "UTF-8", body)
            }

            override fun onPageFinished(view: WebView, page: String) {
                if (page == url) loaded.countDown()
            }
        }
        webView.loadUrl(url)
    }
    assertTrue("Local fixture did not load", loaded.await(5, TimeUnit.SECONDS))
    instrumentation.runOnMainSync {
        activity.findViewById<View>(R.id.native_offline).visibility = View.GONE
        activity.findViewById<View>(R.id.native_portal_loading).visibility = View.GONE
        webView.visibility = View.VISIBLE
    }
    onView(withId(webView.id)).perform(click())
}

internal fun awaitNavigableHistory(webView: WebView) {
    val instrumentation = InstrumentationRegistry.getInstrumentation()
    val deadline = SystemClock.uptimeMillis() + 5000
    var navigable = false
    while (!navigable && SystemClock.uptimeMillis() < deadline) {
        instrumentation.runOnMainSync {
            val history = webView.copyBackForwardList()
            val index = history.currentIndex
            navigable = webView.canGoBack() && index > 0 &&
                history.currentItem?.url?.startsWith("https://native-back.test/") == true &&
                history.getItemAtIndex(index - 1)?.url?.startsWith("https://native-back.test/") == true
        }
        if (!navigable) SystemClock.sleep(50)
    }
    assertTrue("Two fixture entries must reach the native history", navigable)
}
