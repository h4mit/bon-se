package com.metabank.portal;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.util.Log;

@CapacitorPlugin(name = "AppUILibraryPlugin")
public class AppUILibraryPlugin extends Plugin {

    @Override
    public void load() {
        Log.d("MetaBank", "AppUILibraryPlugin loaded");
    }

    @PluginMethod
    public void openLibrary(PluginCall call) {
        Log.d("MetaBank", "AppUILibraryPlugin.openLibrary called");
        call.resolve();
    }
}
