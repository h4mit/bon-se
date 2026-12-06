import SwiftUI

struct OfflineView: View {
    @Environment(\.colorScheme) private var colorScheme
    let retryAction: () -> Void
    let debuggingBlocked: Bool

    init(retryAction: @escaping () -> Void, debuggingBlocked: Bool = false) {
        self.retryAction = retryAction
        self.debuggingBlocked = debuggingBlocked
    }

    private var brandKey: LocalizedStringKey {
        LocalizedStringKey(Bundle.main.object(forInfoDictionaryKey: "CFBundleDisplayName") as? String ?? "")
    }

    private var titleKey: LocalizedStringKey {
        debuggingBlocked ? "debugging.title" : "offline.title"
    }

    private var messageKey: LocalizedStringKey {
        debuggingBlocked ? "debugging.message" : "offline.message"
    }

    private let primary = Color(red: 38 / 255, green: 97 / 255, blue: 156 / 255)
    private let primaryDark = Color(red: 24 / 255, green: 63 / 255, blue: 98 / 255)
    private let textPrimary = Color(red: 15 / 255, green: 23 / 255, blue: 42 / 255)
    private let textSecondary = Color(red: 71 / 255, green: 85 / 255, blue: 105 / 255)

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [
                    Color(red: 248 / 255, green: 250 / 255, blue: 252 / 255),
                    Color(red: 238 / 255, green: 245 / 255, blue: 251 / 255),
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            Circle()
                .fill(Color(red: 233 / 255, green: 208 / 255, blue: 205 / 255).opacity(0.45))
                .frame(width: 190, height: 190)
                .offset(x: 135, y: -330)
                .accessibilityHidden(true)

            Circle()
                .fill(Color(red: 113 / 255, green: 178 / 255, blue: 255 / 255).opacity(0.18))
                .frame(width: 130, height: 130)
                .offset(x: -175, y: 340)
                .accessibilityHidden(true)

            VStack {
                VStack(spacing: 0) {
                    HStack(spacing: 8) {
                        Image("Bon3Symbol")
                            .resizable()
                            .scaledToFit()
                            .frame(width: 30, height: 20)
                            .accessibilityHidden(true)
                        Text(brandKey)
                            .font(.custom("YekanBakhFaNum-SemiBold", size: 14, relativeTo: .subheadline))
                            .foregroundStyle(colorScheme == .dark ? .white : primary)
                    }
                    .padding(.horizontal, 18)
                    .frame(height: 36)
                    .background(colorScheme == .dark ? primaryDark : primary.opacity(0.1), in: Capsule())

                    ZStack {
                        Circle()
                            .fill(primary.opacity(0.06))
                            .frame(width: 104, height: 104)

                        Circle()
                            .fill(primary.opacity(0.1))
                            .frame(width: 88, height: 88)

                        Image(systemName: debuggingBlocked ? "exclamationmark.shield" : "wifi.slash")
                            .font(.system(size: 42, weight: .medium))
                            .foregroundStyle(primary)
                            .accessibilityHidden(true)
                    }
                    .padding(.top, 24)

                    Text(titleKey)
                        .font(.custom("YekanBakhFaNum-SemiBold", size: 23, relativeTo: .title2))
                        .foregroundStyle(textPrimary)
                        .multilineTextAlignment(.center)
                        .padding(.top, 22)

                    Text(messageKey)
                        .font(.custom("YekanBakhFaNum-Regular", size: 16, relativeTo: .body))
                        .foregroundStyle(textSecondary)
                        .multilineTextAlignment(.center)
                        .lineSpacing(6)
                        .padding(.top, 12)

                    if debuggingBlocked {
                        Color.clear
                            .frame(height: 80)
                            .padding(.top, 20)
                            .accessibilityHidden(true)
                    } else {
                        Text("offline.hint")
                            .font(.custom("YekanBakhFaNum-Regular", size: 14, relativeTo: .subheadline))
                            .foregroundStyle(Color(red: 51 / 255, green: 65 / 255, blue: 85 / 255))
                            .multilineTextAlignment(.center)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(14)
                            .background(
                                Color(red: 248 / 255, green: 250 / 255, blue: 252 / 255),
                                in: RoundedRectangle(cornerRadius: 16, style: .continuous)
                            )
                            .overlay {
                                RoundedRectangle(cornerRadius: 16, style: .continuous)
                                    .stroke(Color(red: 227 / 255, green: 232 / 255, blue: 238 / 255))
                            }
                            .padding(.top, 20)
                    }

                    Button(action: retryAction) {
                        Text("offline.retry")
                            .font(.custom("YekanBakhFaNum-SemiBold", size: 16, relativeTo: .headline))
                            .foregroundStyle(.white)
                            .frame(maxWidth: .infinity, minHeight: 56)
                            .background(
                                LinearGradient(
                                    colors: [primary, primaryDark],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                ),
                                in: RoundedRectangle(cornerRadius: 16, style: .continuous)
                            )
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint("offline.retry-accessibility")
                    .padding(.top, 24)
                }
                .padding(.horizontal, 24)
                .padding(.top, 28)
                .padding(.bottom, 24)
                .background(.white, in: RoundedRectangle(cornerRadius: 28, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 28, style: .continuous)
                        .stroke(Color(red: 227 / 255, green: 232 / 255, blue: 238 / 255))
                }
                .shadow(color: primaryDark.opacity(0.1), radius: 22, y: 10)
                .frame(maxWidth: 430)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .padding(.horizontal, 24)
            .padding(.vertical, 32)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(
            Color(red: 248.0 / 255.0, green: 250.0 / 255.0, blue: 252.0 / 255.0)
                .ignoresSafeArea()
        )
        .environment(\.locale, Locale(identifier: "fa"))
        .environment(\.layoutDirection, .rightToLeft)
    }
}
