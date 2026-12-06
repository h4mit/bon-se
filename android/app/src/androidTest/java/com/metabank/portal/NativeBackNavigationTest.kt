package com.metabank.portal

import android.content.Intent
import android.os.SystemClock
import android.view.View
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.lifecycle.Lifecycle
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeBackNavigationTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val authenticationRoutes = listOf(
        "intro", "login", "register", "otp", "forgot-password", "session-unavailable"
    )

    @Test
    fun backWithoutHistoryExitsActivity() = withActivity { activity ->
        instrumentation.runOnMainSync {
            activity.bridge?.webView?.apply {
                stopLoading()
                clearHistory()
            }
            activity.onBackPressedDispatcher.onBackPressed()
        }
        assertActivityExits(activity)
    }

    @Test
    fun backNavigatesHistoryButNeverBehindNativeRecoveryScreen() = withHistoryActivity { activity, webView ->
        evaluate(webView, "history.replaceState(1, '', '/partner/fa/dashboard?next=/partner/fa/login'); history.pushState(2, '', '/second'); history.state")
        instrumentation.runOnMainSync {
            assertTrue(webView.canGoBack())
            activity.findViewById<View>(R.id.native_offline).visibility = View.VISIBLE
            activity.onBackPressedDispatcher.onBackPressed()
        }
        assertEquals("2", evaluate(webView, "history.state"))
        assertActivityResumed(activity)

        instrumentation.runOnMainSync {
            activity.findViewById<View>(R.id.native_offline).visibility = View.GONE
            activity.onBackPressedDispatcher.onBackPressed()
        }
        val deadline = SystemClock.uptimeMillis() + 5000
        var state = evaluate(webView, "history.state")
        while (state != "1" && SystemClock.uptimeMillis() < deadline) {
            SystemClock.sleep(50)
            state = evaluate(webView, "history.state")
        }
        assertEquals("1", state)
        assertActivityResumed(activity)
    }

    @Test
    fun backWithPreviousAuthenticationPageExitsActivity() {
        for (route in authenticationRoutes) {
            withHistoryActivity { activity, webView ->
                evaluate(webView, "history.replaceState(1, '', '/partner/fa/$route?returnUrl=%2Fdashboard'); history.pushState(2, '', '/partner/fa/dashboard'); history.state")
                assertBackExits(activity, webView)
            }
        }
    }

    @Test
    fun backFromAuthenticationPageExitsActivity() {
        for (route in authenticationRoutes) {
            withHistoryActivity { activity, webView ->
                evaluate(webView, "history.replaceState(1, '', '/another/en/dashboard'); history.pushState(2, '', '/another/en/$route/'); history.state")
                assertBackExits(activity, webView)
            }
        }
    }

    private fun assertBackExits(activity: MainActivity, webView: WebView) {
        instrumentation.runOnMainSync {
            activity.findViewById<View>(R.id.native_offline).visibility = View.GONE
            assertTrue(webView.canGoBack())
            val currentIndex = webView.copyBackForwardList().currentIndex
            activity.onBackPressedDispatcher.onBackPressed()
            assertEquals(currentIndex, webView.copyBackForwardList().currentIndex)
        }
        assertActivityExits(activity)
    }

    private fun assertActivityExits(activity: MainActivity) {
        instrumentation.waitForIdleSync()
        instrumentation.runOnMainSync {
            assertTrue(activity.isFinishing || activity.isDestroyed)
        }
    }

    private fun withHistoryActivity(check: (MainActivity, WebView) -> Unit) = withActivity { activity ->
        // Run this case with APP_DEVELOPMENT_MODE=true when ADB is enabled.
        assumeTrue("A running bridge is required", activity.bridge != null)
        val webView = requireNotNull(activity.bridge?.webView)
        val loaded = CountDownLatch(1)
        instrumentation.runOnMainSync {
            webView.stopLoading()
            webView.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    loaded.countDown()
                }
            }
            webView.loadDataWithBaseURL(
                "https://native-back.test/", "<html><body>Back navigation fixture</body></html>",
                "text/html", "UTF-8", null
            )
        }
        assertTrue("Local fixture did not load", loaded.await(5, TimeUnit.SECONDS))
        check(activity, webView)
    }

    private fun withActivity(check: (MainActivity) -> Unit) {
        val context = instrumentation.targetContext
        val intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val activity = instrumentation.startActivitySync(intent) as MainActivity
        try {
            check(activity)
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
        }
    }

    private fun assertActivityResumed(activity: MainActivity) {
        instrumentation.waitForIdleSync()
        instrumentation.runOnMainSync {
            assertFalse(activity.isFinishing)
            assertEquals(Lifecycle.State.RESUMED, activity.lifecycle.currentState)
        }
    }

    private fun evaluate(webView: WebView, script: String): String {
        val completed = CountDownLatch(1)
        val result = AtomicReference("")
        instrumentation.runOnMainSync {
            webView.evaluateJavascript(script) {
                result.set(it)
                completed.countDown()
            }
        }
        assertTrue("JavaScript evaluation did not finish", completed.await(5, TimeUnit.SECONDS))
        return result.get()
    }
}
