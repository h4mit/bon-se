package com.bon3.portal

import android.webkit.WebViewClient
import org.junit.Assert.assertEquals
import org.junit.Test

class NativeDocumentFailureTest {
    @Test
    fun mapsDocumentErrorsToLocalSupportMessages() {
        val cases = mapOf(
            WebViewClient.ERROR_CONNECT to NativeDocumentFailure.CONNECTION,
            WebViewClient.ERROR_HOST_LOOKUP to NativeDocumentFailure.CONNECTION,
            WebViewClient.ERROR_TIMEOUT to NativeDocumentFailure.TIMEOUT,
            WebViewClient.ERROR_FAILED_SSL_HANDSHAKE to NativeDocumentFailure.TLS,
            WebViewClient.ERROR_UNKNOWN to NativeDocumentFailure.DOCUMENT,
        )

        for ((code, expected) in cases) {
            assertEquals(expected, NativeDocumentFailure.fromWebView(code))
        }
    }
}
