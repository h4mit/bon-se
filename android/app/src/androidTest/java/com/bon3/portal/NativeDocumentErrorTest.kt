package com.bon3.portal

import android.content.Intent
import android.net.Uri
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.getcapacitor.Bridge
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeNotNull
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class NativeDocumentErrorTest {
    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val serverError = WebResourceResponse("text/plain", "UTF-8", 503, "Unavailable", emptyMap(), null)

    @Test
    fun onlyDocumentHttpFailuresReplaceThePortal() = withBridge { bridge ->
        instrumentation.runOnMainSync {
            val failures = mutableListOf<NativeDocumentFailure>()
            val client = NativeWebViewClient(bridge, { failures.add(it) }, {})
            client.onReceivedHttpError(bridge.webView, request(false), serverError)
            assertTrue(failures.isEmpty())
            client.onReceivedHttpError(bridge.webView, request(true), serverError)
            client.onReceivedHttpError(bridge.webView, request(true), serverError)
            assertEquals(listOf(NativeDocumentFailure.SERVER), failures)
            client.stop()
        }
    }

    @Test
    fun supersededMainDocumentErrorsDoNotCancelTheCurrentLoad() = withBridge { bridge ->
        instrumentation.runOnMainSync {
            val failures = mutableListOf<NativeDocumentFailure>()
            val client = NativeWebViewClient(bridge, { failures.add(it) }, {})
            val old = request(true, "first")
            val current = request(true, "second")
            client.onPageStarted(bridge.webView, old.url.toString(), null)
            client.onPageStarted(bridge.webView, current.url.toString(), null)
            client.onReceivedHttpError(bridge.webView, old, serverError)
            assertTrue(failures.isEmpty())
            client.onReceivedHttpError(bridge.webView, current, serverError)
            assertEquals(listOf(NativeDocumentFailure.SERVER), failures)
            client.stop()
        }
    }

    @Test
    fun aLatePageStartCannotRearmAFailedDocument() = withBridge { bridge ->
        instrumentation.runOnMainSync {
            val failures = mutableListOf<NativeDocumentFailure>()
            val client = NativeWebViewClient(bridge, { failures.add(it) }, {})
            val document = request(true)
            client.onReceivedHttpError(bridge.webView, document, serverError)
            client.onPageStarted(bridge.webView, document.url.toString(), null)
            client.onPageCommitVisible(bridge.webView, document.url.toString())
            client.onReceivedHttpError(bridge.webView, document, serverError)
            assertEquals(listOf(NativeDocumentFailure.SERVER), failures)
            client.stop()
        }
    }

    @Test
    fun retryAllowsEarlyErrorsFromAPreviouslySupersededUrl() = withBridge { bridge ->
        instrumentation.runOnMainSync {
            val failures = mutableListOf<NativeDocumentFailure>()
            val client = NativeWebViewClient(bridge, { failures.add(it) }, {})
            val document = request(true)
            client.onPageStarted(bridge.webView, document.url.toString(), null)
            client.onReceivedHttpError(bridge.webView, document, serverError)
            client.observeInitialLoad()
            client.onPageStarted(bridge.webView, bridge.appUrl, null)
            client.onReceivedHttpError(bridge.webView, document, serverError)
            assertEquals(listOf(NativeDocumentFailure.SERVER, NativeDocumentFailure.SERVER), failures)
            client.stop()
        }
    }

    @Test
    fun retryWithoutANavigationCallbackTimesOutAfterThePreviousAttemptFailed() = withBridge { bridge ->
        val timedOut = CountDownLatch(1)
        lateinit var client: NativeWebViewClient
        instrumentation.runOnMainSync {
            client = NativeWebViewClient(bridge, { if (it == NativeDocumentFailure.TIMEOUT) timedOut.countDown() }, {})
            client.onReceivedHttpError(bridge.webView, request(true), serverError)
            client.observeInitialLoad()
        }
        try {
            assertTrue(timedOut.await(35, TimeUnit.SECONDS))
        } finally {
            instrumentation.runOnMainSync { client.stop() }
        }
    }

    private fun withBridge(check: (Bridge) -> Unit) {
        val intent = Intent(instrumentation.targetContext, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val activity = instrumentation.startActivitySync(intent) as MainActivity
        try {
            assumeNotNull(activity.bridge)
            check(checkNotNull(activity.bridge))
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
        }
    }

    private fun request(mainFrame: Boolean, path: String = "document"): WebResourceRequest = object : WebResourceRequest {
        override fun getUrl(): Uri = Uri.parse("https://portal.example.test/$path")
        override fun isForMainFrame() = mainFrame
        override fun isRedirect() = false
        override fun hasGesture() = false
        override fun getMethod() = "GET"
        override fun getRequestHeaders(): Map<String, String> = emptyMap()
    }
}
