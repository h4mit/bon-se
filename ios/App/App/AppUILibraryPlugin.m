#import <Foundation/Foundation.h>
#import <Capacitor/Capacitor-Swift.h>
#import <Capacitor/Capacitor.h>

CAP_PLUGIN(AppUILibraryPlugin, "AppUILibraryPlugin",
    CAP_PLUGIN_METHOD(openLibrary, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(showNativeView, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(updateNativeView, CAPPluginReturnPromise);
    CAP_PLUGIN_METHOD(hideNativeView, CAPPluginReturnPromise);
)
