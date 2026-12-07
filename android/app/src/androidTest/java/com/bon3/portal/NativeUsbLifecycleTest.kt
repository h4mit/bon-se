package com.bon3.portal

import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class NativeUsbLifecycleTest {
    @Test
    fun resumedActivityRecreatesOnceWhenItsUsbPolicyChanges() {
        ActivityScenario.launch(MainActivity::class.java).use { scenario ->
            lateinit var previous: MainActivity
            var originallyBlocked = false
            scenario.onActivity { activity ->
                previous = activity
                originallyBlocked = activity.bridge == null
                repeat(2) {
                    activity.updateConnectivity(retryRequested = false, debugging = !originallyBlocked)
                }
            }
            InstrumentationRegistry.getInstrumentation().waitForIdleSync()
            scenario.onActivity { activity ->
                assertTrue(previous.isDestroyed)
                assertNotSame(previous, activity)
                assertEquals(originallyBlocked, activity.bridge == null)
            }
        }
    }
}
