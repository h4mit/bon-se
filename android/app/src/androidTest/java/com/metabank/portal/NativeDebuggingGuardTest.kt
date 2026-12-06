package com.metabank.portal

import android.content.Intent
import android.provider.Settings
import android.view.View
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.getcapacitor.CapConfig
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeDebuggingGuardTest {
    @Test
    fun adbEnabledLaunchUsesNativeScreenUnlessDevelopmentIsExplicit() {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val context = instrumentation.targetContext
        assumeTrue(Settings.Global.getInt(context.contentResolver, Settings.Global.ADB_ENABLED, 0) != 0)
        val developmentMode = CapConfig.loadDefault(context)
            .getPluginConfiguration("NativeSecurity").getBoolean("developmentMode", false)
        val intent = Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        val activity = instrumentation.startActivitySync(intent) as MainActivity
        try {
            instrumentation.runOnMainSync {
                if (developmentMode) {
                    assertNotNull(activity.bridge)
                } else {
                    assertNull(activity.bridge)
                    assertEquals(View.VISIBLE, activity.findViewById<View>(R.id.native_offline).visibility)
                    assertEquals(
                        "USB debugging",
                        activity.findViewById<TextView>(R.id.native_offline_title).text.toString()
                    )
                    assertEquals(View.LAYOUT_DIRECTION_RTL, activity.findViewById<View>(R.id.native_offline).layoutDirection)
                    assertEquals("تلاش دوباره", activity.findViewById<TextView>(R.id.native_offline_retry).text.toString())
                }
            }
        } finally {
            instrumentation.runOnMainSync { activity.finish() }
        }
    }
}
