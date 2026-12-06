import SwiftUI

public struct SettingsView: View {
    @State private var notificationsEnabled = true
    @State private var useBiometrics = false
    @State private var darkModeEnabled = false
    @State private var syncInterval = 15.0
    @State private var selectedServer = "US East (Primary)"
    @State private var showResetConfirmation = false
    
    let servers = ["US East (Primary)", "US West (Backup)", "EU Central", "AP South"]

    public init() {}

    public var body: some View {
        NavigationView {
            Form {
                // Section: Account and Notifications
                Section {
                    Toggle(isOn: $notificationsEnabled) {
                        Label {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Push Notifications")
                                    .foregroundColor(.primary)
                                Text("Receive real-time updates and alerts")
                                    .font(.caption2)
                                    .foregroundColor(.secondary)
                            }
                        } icon: {
                            Image(systemName: "bell.badge.fill")
                                .foregroundColor(.red)
                        }
                    }
                    
                    Toggle(isOn: $useBiometrics) {
                        Label {
                            VStack(alignment: .leading, spacing: 2) {
                                Text("Biometric Lock")
                                    .foregroundColor(.primary)
                                Text("Secure access with Face ID / Touch ID")
                                    .font(.caption2)
                                    .foregroundColor(.secondary)
                            }
                        } icon: {
                            Image(systemName: "faceid")
                                .foregroundColor(.blue)
                        }
                    }
                } header: {
                    Text("Security & Notifications")
                }
                
                // Section: App Preferences
                Section {
                    Toggle(isOn: $darkModeEnabled) {
                        Label("Dark Mode Override", systemImage: "moon.fill")
                            .foregroundColor(.purple)
                    }
                    
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Label("Sync Frequency", systemImage: "arrow.triangle.2.circlepath")
                                .foregroundColor(.green)
                            Spacer()
                            Text("\(Int(syncInterval)) minutes")
                                .foregroundColor(.secondary)
                                .fontWeight(.medium)
                        }
                        
                        Slider(value: $syncInterval, in: 5...60, step: 5)
                            .tint(.green)
                    }
                    .padding(.vertical, 4)
                } header: {
                    Text("App Preferences")
                }
                
                // Section: Data & Sync Servers
                Section {
                    Picker(selection: $selectedServer, label: Label("Active Gateway", systemImage: "server.rack")) {
                        ForEach(servers, id: \.self) { server in
                            Text(server).tag(server)
                        }
                    }
                    .pickerStyle(.menu)
                    .foregroundColor(.orange)
                    
                    Button(role: .destructive, action: {
                        showResetConfirmation = true
                    }) {
                        Label("Clear Cached Resources", systemImage: "trash.fill")
                    }
                } header: {
                    Text("Storage & Networks")
                }
                
                // Section: About & Info
                Section {
                    HStack {
                        Label("App Version", systemImage: "info.circle")
                            .foregroundColor(.gray)
                        Spacer()
                        Text("1.0.0 (Build 42)")
                            .foregroundColor(.secondary)
                    }
                } header: {
                    Text("Information")
                }
            }
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .confirmationDialog(
                "Are you sure you want to clear your local cache?",
                isPresented: $showResetConfirmation,
                titleVisibility: .visible
            ) {
                Button("Clear Cache", role: .destructive) {
                    // Action to clear cache
                }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text("This will delete all temporary dashboards, connection logs, and custom assets. This action cannot be undone.")
            }
        }
    }
}

#Preview {
    SettingsView()
}
