# Implementation Plan - Fix Widget Loading on Android

The shell app is now connecting to the backend, but widgets are not loading (blank space). This is primarily caused by a missing native implementation of the `AppUILibraryPlugin` on Android, which causes a runtime error that halts widget initialization.

## User Review Required

> [!IMPORTANT]
> I will be adding a new Java file to your Android project to implement the missing `AppUILibraryPlugin`.
> You will need to rebuild and run the app after these changes.

## Proposed Changes

### Android Project (Native)

#### [NEW] [AppUILibraryPlugin.java](file:///Users/amin/metabase/metabase-workspace/android/app/src/main/java/ir/metabank/portal/AppUILibraryPlugin.java)

- Create a basic implementation of the `AppUILibraryPlugin` to mirror the iOS functionality (at least the API signature) so the frontend doesn't crash.

#### [MODIFY] [MainActivity.java](file:///Users/amin/metabase/metabase-workspace/android/app/src/main/java/ir/metabank/portal/MainActivity.java)

- Register the new `AppUILibraryPlugin` in the Capacitor bridge.

### Frontend Configurations

#### [MODIFY] [capacitor.config.ts](file:///Users/amin/metabase/metabase-workspace/capacitor.config.ts)

- Ensure the `androidScheme` is set to `http` (already done) to avoid mixed content issues when talking to the local backend.

---

## Verification Plan

### Manual Verification

1. Apply the changes.
2. Build and run the Android app in the emulator.
3. Check the logs (Logcat) to ensure the "AppUILibraryPlugin is not implemented" error is gone.
4. Verify that widgets now render correctly instead of showing blank space.
