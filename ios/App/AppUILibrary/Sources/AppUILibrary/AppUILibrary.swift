import SwiftUI

/// Main container for the AppUILibrary containing both the Profile and Settings pages.
public struct AppUILibraryShowcaseView: View {
    @State private var selectedTab = 0

    public init() {}

    public var body: some View {
        TabView(selection: $selectedTab) {
            ProfileView()
                .tabItem {
                    Label("Profile", systemImage: "person.crop.circle.fill")
                }
                .tag(0)
            
            SettingsView()
                .tabItem {
                    Label("Settings", systemImage: "gearshape.fill")
                }
                .tag(1)
        }
        .accentColor(.blue)
    }
}

#Preview {
    AppUILibraryShowcaseView()
}
