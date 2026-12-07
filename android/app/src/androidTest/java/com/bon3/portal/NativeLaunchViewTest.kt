package com.bon3.portal

import android.view.View
import android.widget.Button
import android.widget.FrameLayout
import android.widget.TextView
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeLaunchViewTest {
    @Test
    fun firstDocumentIsCoveredUntilReadyWithoutEnablingAnEarlyRetry() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            scenario.onActivity { activity ->
                val container = FrameLayout(activity)
                val screen = NativeOfflineView(container) {}
                val loading = container.findViewById<View>(R.id.native_portal_loading)
                val title = container.findViewById<TextView>(R.id.native_portal_loading_title)
                val retry = container.findViewById<Button>(R.id.native_offline_retry)

                screen.render(false, false, null, false)
                assertTrue(screen.coversPortal)
                assertFalse(screen.isVisible)
                assertEquals(View.VISIBLE, loading.visibility)
                assertEquals(activity.getString(R.string.portal_loading), title.text.toString())
                assertEquals(View.IMPORTANT_FOR_ACCESSIBILITY_YES, title.importantForAccessibility)

                screen.render(false, false, NativeDocumentFailure.TIMEOUT, false)
                assertEquals(View.GONE, loading.visibility)
                assertTrue(screen.isVisible)
                assertTrue(retry.isEnabled)
                screen.render(false, false, NativeDocumentFailure.TIMEOUT, true)
                assertFalse(retry.isEnabled)

                screen.portalReady()
                screen.render(false, false, null, false)
                assertFalse(screen.coversPortal)
                screen.render(false, true, null, false)
                screen.render(false, false, null, false)
                assertFalse(screen.coversPortal)
                assertEquals(View.GONE, loading.visibility)
            }
        }
    }
}
