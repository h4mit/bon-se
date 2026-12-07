package com.bon3.portal

import android.content.res.Configuration
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.ImageView
import android.widget.TextView
import java.util.Locale

internal class NativeOfflineView(content: ViewGroup, retry: () -> Unit) {
    private val inflater = LayoutInflater.from(content.context)
    private val loading = inflater.inflate(R.layout.native_portal_loading, content, false)
    private val view = inflater.inflate(R.layout.native_offline, content, false)
    private var waitingForFirstPage = true
    private val retryButton = view.findViewById<Button>(R.id.native_offline_retry)
    private val title = view.findViewById<TextView>(R.id.native_offline_title)
    private val message = view.findViewById<TextView>(R.id.native_offline_message)
    private val hint = view.findViewById<TextView>(R.id.native_offline_hint)
    private val icon = view.findViewById<ImageView>(R.id.native_offline_icon)
    private val persian = content.context.createConfigurationContext(
        Configuration(content.resources.configuration).apply {
            setLocale(Locale.forLanguageTag("fa"))
        }
    )

    val isVisible: Boolean get() = view.visibility == View.VISIBLE

    val coversPortal: Boolean get() = isVisible || loading.visibility == View.VISIBLE

    init {
        retryButton.setOnClickListener { retry() }
        content.addView(loading)
        content.addView(view)
        view.visibility = View.GONE
    }

    fun portalReady() {
        waitingForFirstPage = false
        loading.visibility = View.GONE
    }

    fun render(debugging: Boolean, offline: Boolean, failure: NativeDocumentFailure?, retrying: Boolean) {
        val english = !debugging && view.resources.configuration.locales[0].language == "en"
        val strings = if (english) view.context else persian
        val rtl = !english
        view.layoutDirection = if (rtl) View.LAYOUT_DIRECTION_RTL else View.LAYOUT_DIRECTION_LTR
        for (text in arrayOf(title, message, hint, retryButton)) {
            text.textDirection = if (rtl) View.TEXT_DIRECTION_RTL else View.TEXT_DIRECTION_LTR
        }
        title.text = strings.getString(when {
            debugging -> R.string.debugging_title
            offline -> R.string.offline_title
            failure != null -> R.string.offline_request_title
            else -> R.string.offline_title
        })
        message.text = strings.getString(when {
            debugging -> R.string.debugging_message
            offline -> R.string.offline_message
            failure != null -> failure.message
            else -> R.string.offline_message
        })
        hint.text = strings.getString(when {
            debugging -> R.string.debugging_hint
            offline -> R.string.offline_hint
            failure != null -> R.string.offline_request_hint
            else -> R.string.offline_hint
        })
        retryButton.text = strings.getString(R.string.offline_retry)
        retryButton.isEnabled = !retrying
        icon.setImageResource(if (debugging) R.drawable.ic_debugging_blocked else R.drawable.ic_offline)
        view.visibility = if (debugging || offline || failure != null) View.VISIBLE else View.GONE
        loading.visibility = if (waitingForFirstPage && !isVisible) View.VISIBLE else View.GONE
        view.bringToFront()
    }
}
