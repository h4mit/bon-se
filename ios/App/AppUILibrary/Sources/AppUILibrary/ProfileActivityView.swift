import SwiftUI

struct ProfileActivityView: View {
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Recent Activity")
                .font(.headline)
                .foregroundColor(.primary)
                .padding(.horizontal)

            VStack(alignment: .leading, spacing: 16) {
                ActivityRowView(
                    activity: "Published Bon3 Dashboard v2.4",
                    time: "2 hours ago",
                    icon: "arrow.up.doc.fill",
                    iconBgColor: .blue
                )
                ActivityRowView(
                    activity: "Updated layout for Settings SwiftUI view",
                    time: "Yesterday",
                    icon: "slider.horizontal.3",
                    iconBgColor: .purple
                )
            }
            .padding()
            .background(Color(uiColor: .secondarySystemGroupedBackground))
            .cornerRadius(12)
            .padding(.horizontal)
            .shadow(color: Color.black.opacity(0.03), radius: 5, x: 0, y: 2)
        }
    }
}

private struct ActivityRowView: View {
    let activity: String
    let time: String
    let icon: String
    let iconBgColor: Color

    var body: some View {
        HStack(spacing: 16) {
            ZStack {
                RoundedRectangle(cornerRadius: 8, style: .continuous)
                    .fill(iconBgColor.opacity(0.1))
                    .frame(width: 40, height: 40)

                Image(systemName: icon)
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(iconBgColor)
            }

            VStack(alignment: .leading, spacing: 4) {
                Text(activity)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(.primary)
                    .lineLimit(2)

                Text(time)
                    .font(.caption)
                    .foregroundColor(.secondary)
            }
            Spacer()
        }
    }
}
