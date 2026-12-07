package com.bon3.portal

import android.os.Handler
import android.os.Looper
import android.webkit.WebView

internal class NativePortalStartup(
    private val onReady: () -> Unit,
    private val onFailure: (NativeDocumentFailure) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())
    private val readyExpression = """
        (() => {
            const route = document.querySelector('mb-app-root > router-outlet')?.nextElementSibling;
            return Boolean(route && !route.matches('lib-global-progress-bar, lib-toast') &&
                (route.innerText.trim() || route.querySelector('button, input, img, iframe, canvas, [aria-label]')));
        })()
    """.trimIndent()
    private var generation = 0L
    private var pending = false
    private var documentCommitted = false
    private val deadline = Runnable {
        if (pending) {
            val failure = if (documentCommitted) NativeDocumentFailure.BOOTSTRAP else NativeDocumentFailure.TIMEOUT
            cancel()
            onFailure(failure)
        }
    }

    fun start() {
        cancel()
        pending = true
        documentCommitted = false
        main.postDelayed(deadline, 25_000L)
    }

    fun committed(view: WebView) {
        if (pending && !documentCommitted) {
            documentCommitted = true
            checkShell(view, generation)
        }
    }

    fun cancel() {
        generation++
        pending = false
        main.removeCallbacksAndMessages(null)
    }

    private fun checkShell(view: WebView, attempt: Long) {
        if (pending && generation == attempt) {
            view.evaluateJavascript(readyExpression) { result ->
                if (pending && generation == attempt) {
                    if (result == "true") {
                        cancel()
                        onReady()
                    } else {
                        main.postDelayed({ checkShell(view, attempt) }, 500L)
                    }
                }
            }
        }
    }
}
