package com.bon3.portal

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

@RunWith(AndroidJUnit4::class)
class PackageIdentityTest {
    @Test
    fun packageNameMatchesABon3Flavor() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        assertTrue(context.packageName in setOf("com.bon3.portal", "com.bon3.partner"))
    }
}
