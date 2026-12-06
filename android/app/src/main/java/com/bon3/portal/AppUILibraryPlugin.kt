package com.bon3.portal

import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin

@CapacitorPlugin(name = "AppUILibraryPlugin")
class AppUILibraryPlugin : Plugin() {
    @PluginMethod
    fun openLibrary(call: PluginCall) {
        call.resolve()
    }
}
