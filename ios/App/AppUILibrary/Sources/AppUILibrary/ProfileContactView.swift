import SwiftUI
import UIKit

struct ProfileContactView: View {
    let isEditing: Bool
    let email: String
    let phoneNumber: String
    let location: String
    @Binding var tempEmail: String
    @Binding var tempPhoneNumber: String
    @Binding var tempLocation: String

    var body: some View {
        VStack(alignment: .leading, spacing: 16) {
            Text("Contact Information")
                .font(.headline)
                .foregroundColor(.primary)
                .padding(.horizontal)

            VStack(spacing: 0) {
                DetailRowView(
                    icon: "envelope.fill",
                    title: "Email",
                    isEditing: isEditing,
                    text: $tempEmail,
                    fallbackText: email,
                    keyboardType: .emailAddress
                )
                Divider()
                    .padding(.leading, 54)
                DetailRowView(
                    icon: "phone.fill",
                    title: "Phone",
                    isEditing: isEditing,
                    text: $tempPhoneNumber,
                    fallbackText: phoneNumber,
                    keyboardType: .phonePad
                )
                Divider()
                    .padding(.leading, 54)
                DetailRowView(
                    icon: "mappin.and.ellipse",
                    title: "Location",
                    isEditing: isEditing,
                    text: $tempLocation,
                    fallbackText: location,
                    keyboardType: .default
                )
            }
            .background(Color(uiColor: .secondarySystemGroupedBackground))
            .cornerRadius(12)
            .padding(.horizontal)
            .shadow(color: Color.black.opacity(0.03), radius: 5, x: 0, y: 2)
        }
    }
}

private struct DetailRowView: View {
    let icon: String
    let title: String
    let isEditing: Bool
    @Binding var text: String
    let fallbackText: String
    let keyboardType: UIKeyboardType

    var body: some View {
        HStack(spacing: 16) {
            ZStack {
                Circle()
                    .fill(Color.blue.opacity(0.1))
                    .frame(width: 36, height: 36)

                Image(systemName: icon)
                    .font(.system(size: 16, weight: .medium))
                    .foregroundColor(.blue)
            }

            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.caption)
                    .foregroundColor(.secondary)

                if isEditing {
                    TextField(title, text: $text)
                        .font(.body)
                        .foregroundColor(.primary)
                        .keyboardType(keyboardType)
                        .textFieldStyle(.plain)
                } else {
                    Text(fallbackText)
                        .font(.body)
                        .foregroundColor(.primary)
                }
            }
            Spacer()
        }
        .padding(.vertical, 12)
        .padding(.horizontal, 16)
    }
}
