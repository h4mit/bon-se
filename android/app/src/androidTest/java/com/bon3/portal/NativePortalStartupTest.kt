package com.bon3.portal

import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

@RunWith(AndroidJUnit4::class)
class NativePortalStartupTest {
    @Test
    fun acceptsTheBootstrappedShell() {
        assertEquals("ready", inspect("<router-outlet></router-outlet><main>Dashboard</main>"))
    }

    @Test
    fun classifiesACommittedEmptyShellAsBootstrapFailure() {
        val waiting = "<router-outlet></router-outlet><lib-global-progress-bar></lib-global-progress-bar>"
        assertEquals(NativeDocumentFailure.BOOTSTRAP.name, inspect(waiting))
    }

    private fun inspect(body: String): String {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val finished = CountDownLatch(1)
        val result = AtomicReference("")
        lateinit var browser: WebView
        lateinit var startup: NativePortalStartup
        fun finish(value: String) {
            result.set(value)
            finished.countDown()
        }
        instrumentation.runOnMainSync {
            startup = NativePortalStartup({ finish("ready") }, { finish(it.name) })
            browser = WebView(instrumentation.targetContext)
            browser.settings.javaScriptEnabled = true
            browser.webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    startup.committed(view)
                }
            }
            startup.start()
            browser.loadDataWithBaseURL(null, "<mb-app-root>$body</mb-app-root>", "text/html", "UTF-8", null)
        }
        try {
            assertTrue(finished.await(35, TimeUnit.SECONDS))
            return result.get()
        } finally {
            instrumentation.runOnMainSync {
                startup.cancel()
                browser.destroy()
            }
        }
    }
}
