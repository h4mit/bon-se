package com.bon3.portal

import android.graphics.Bitmap
import android.net.http.SslError
import android.webkit.SslErrorHandler
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import com.getcapacitor.Bridge
import com.getcapacitor.BridgeWebViewClient

internal class NativeWebViewClient(
    bridge: Bridge,
    private val onFailure: (NativeDocumentFailure) -> Unit,
    private val onCommit: () -> Unit,
) : BridgeWebViewClient(bridge) {
    private val appUrl = bridge.appUrl
    private var mainUrl = appUrl
    private val supersededUrls = LinkedHashSet<String>()
    private var failed = false
    private val startup = NativePortalStartup(onCommit, ::fail)

    fun observeInitialLoad() {
        failed = false
        supersededUrls.clear()
        mainUrl = appUrl
        startup.start()
    }

    fun stop() {
        startup.cancel()
    }

    override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
        super.onPageStarted(view, url, favicon)
        if (!failed) {
            track(url)
            startup.start()
        }
    }

    private fun track(url: String) {
        if (url != mainUrl) {
            supersededUrls.remove(url)
            supersededUrls.add(mainUrl)
            if (supersededUrls.size > 8) supersededUrls.remove(supersededUrls.first())
            mainUrl = url
        }
    }

    private fun isCurrentMainFrame(request: WebResourceRequest) =
        request.isForMainFrame && request.url.toString() !in supersededUrls

    override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
        super.onReceivedError(view, request, error)
        if (isCurrentMainFrame(request)) {
            fail(NativeDocumentFailure.fromWebView(error.errorCode))
        }
    }

    override fun onReceivedHttpError(view: WebView, request: WebResourceRequest, response: WebResourceResponse) {
        super.onReceivedHttpError(view, request, response)
        if (isCurrentMainFrame(request)) {
            fail(NativeDocumentFailure.SERVER)
        }
    }

    override fun onReceivedSslError(view: WebView, handler: SslErrorHandler, error: SslError) {
        handler.cancel()
        if (error.url == mainUrl) {
            fail(NativeDocumentFailure.TLS)
        }
    }

    override fun onPageCommitVisible(view: WebView, url: String) {
        super.onPageCommitVisible(view, url)
        if (!failed && url !in supersededUrls) {
            track(url)
            startup.committed(view)
        }
    }

    private fun fail(failure: NativeDocumentFailure) {
        if (!failed) {
            failed = true
            startup.cancel()
            onFailure(failure)
        }
    }
}

internal enum class NativeDocumentFailure(val message: Int) {
    CONNECTION(R.string.offline_request_connection),
    TIMEOUT(R.string.offline_request_timeout),
    TLS(R.string.offline_request_tls),
    SERVER(R.string.offline_request_server),
    DOCUMENT(R.string.offline_request_document),
    BOOTSTRAP(R.string.offline_request_bootstrap);

    companion object {
        fun fromWebView(errorCode: Int): NativeDocumentFailure = when (errorCode) {
            WebViewClient.ERROR_CONNECT, WebViewClient.ERROR_HOST_LOOKUP -> CONNECTION
            WebViewClient.ERROR_TIMEOUT -> TIMEOUT
            WebViewClient.ERROR_FAILED_SSL_HANDSHAKE -> TLS
            else -> DOCUMENT
        }
    }
}
