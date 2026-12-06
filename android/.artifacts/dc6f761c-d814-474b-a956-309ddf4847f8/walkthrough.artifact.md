# Walkthrough - Fixed Widget Loading and Backend Connection on Android

I have implemented the missing native Android components and adjusted configurations to fix the connection and widget rendering issues.

## Changes Made

### Native Android Fixes

- **[NEW] [AppUILibraryPlugin.java](file:///Users/amin/metabase/metabase-workspace/android/app/src/main/java/ir/metabank/portal/AppUILibraryPlugin.java)**: Created the missing Capacitor plugin for Android. This prevents the "plugin not implemented" error that was blocking widget loading.
- **[MODIFY] [MainActivity.java](file:///Users/amin/metabase/metabase-workspace/android/app/src/main/java/ir/metabank/portal/MainActivity.java)**: Explicitly registered the `AppUILibraryPlugin` in the activity lifecycle.
- **[AndroidManifest.xml](file:///Users/amin/metabase/metabase-workspace/android/app/src/main/AndroidManifest.xml)**: Enabled `usesCleartextTraffic` to allow HTTP communication with your local backend.

### Capacitor Configuration

- **[capacitor.config.ts](file:///Users/amin/metabase/metabase-workspace/capacitor.config.ts)**: Changed `androidScheme` from `https` to `http`.
   - > [!REASON]
   - > This fixes **"Mixed Content"** errors where the WebView blocks insecure HTTP backend calls because the shell was running on HTTPS.

### Shared Logic Updates

- **[admin-control.service.ts](file:///Users/amin/metabase/metabase-workspace/libs/control/client/src/lib/api/admin-control.service.ts)**: Updated the API base factory to use `10.0.2.2` when running on Android.
- **Backend CORS**: Updated `main.ts` to allow the emulator's IP (`10.0.2.2`).

## Verification Plan

### Manual Verification

1. **Rebuild the Android App**: Perform a clean build and run in the emulator.
2. **Check Widgets**: Widgets should now render instead of showing blank space.
3. **Check Logs**: Verify in Logcat that there are no "plugin is not implemented" errors.
