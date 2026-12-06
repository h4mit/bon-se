import SwiftUI
import UIKit

public struct ProfileView: View {
    @State private var email: String = "alex.johnson@company.com"
    @State private var phoneNumber: String = "+1 (555) 019-2834"
    @State private var location: String = "San Francisco, CA"
    @State private var isEditing: Bool = false
    @State private var showSaveAlert: Bool = false

    // Original values to reset if editing is cancelled
    @State private var tempEmail: String = ""
    @State private var tempPhoneNumber: String = ""
    @State private var tempLocation: String = ""

    public init() {}

    public var body: some View {
        NavigationView {
            ScrollView {
                VStack(spacing: 24) {
                    ProfileHeaderView(isEditing: isEditing)

                    HStack(spacing: 16) {
                        StatCardView(title: "Completed", value: "148", icon: "checkmark.circle.fill", color: .green)
                        StatCardView(title: "Efficiency", value: "94.2%", icon: "chart.bar.fill", color: .blue)
                        StatCardView(title: "Projects", value: "12", icon: "folder.fill", color: .orange)
                    }
                    .padding(.horizontal)

                    ProfileContactView(
                        isEditing: isEditing,
                        email: email,
                        phoneNumber: phoneNumber,
                        location: location,
                        tempEmail: $tempEmail,
                        tempPhoneNumber: $tempPhoneNumber,
                        tempLocation: $tempLocation
                    )

                    ProfileActivityView()
                }
                .padding(.bottom, 32)
            }
            .background(Color(uiColor: .systemGroupedBackground))
            .navigationTitle("Profile")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .navigationBarTrailing) {
                    Button(action: {
                        if isEditing {
                            // Save actions
                            email = tempEmail
                            phoneNumber = tempPhoneNumber
                            location = tempLocation
                            isEditing = false
                            showSaveAlert = true
                        } else {
                            // Enter edit mode, initialize temp fields
                            tempEmail = email
                            tempPhoneNumber = phoneNumber
                            tempLocation = location
                            withAnimation {
                                isEditing = true
                            }
                        }
                    }) {
                        Text(isEditing ? "Save" : "Edit")
                            .fontWeight(.semibold)
                    }
                }

                ToolbarItem(placement: .navigationBarLeading) {
                    if isEditing {
                        Button("Cancel") {
                            withAnimation {
                                isEditing = false
                            }
                        }
                    }
                }
            }
            .alert("Profile Updated", isPresented: $showSaveAlert) {
                Button("OK", role: .cancel) { }
            } message: {
                Text("Your contact details have been successfully saved.")
            }
        }
    }
}

private struct StatCardView: View {
    let title: String
    let value: String
    let icon: String
    let color: Color

    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: icon)
                .font(.title2)
                .foregroundColor(color)

            Text(value)
                .font(.headline)
                .fontWeight(.bold)
                .foregroundColor(.primary)

            Text(title)
                .font(.caption2)
                .foregroundColor(.secondary)
                .textCase(.uppercase)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16)
        .background(Color(uiColor: .secondarySystemGroupedBackground))
        .cornerRadius(12)
        .shadow(color: Color.black.opacity(0.03), radius: 5, x: 0, y: 2)
    }
}

#Preview {
    ProfileView()
}
