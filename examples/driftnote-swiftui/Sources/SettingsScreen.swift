import SwiftUI

// Port of src/screens/SettingsScreen.tsx (first viewport; the page scrolls).

struct SectionTitle: View {
    @Environment(\.theme) private var theme
    let text: String
    var body: some View {
        // RN reports the padded, full-width text box as the element: make the padded frame the accessible element
        Txt(text: text, size: 12, weight: .bold, color: theme.textMuted, kerning: 0.8, fill: true)
            .padding(.horizontal, 4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .rnPressable(text)
            .padding(.top, 18).padding(.bottom, 6)
    }
}

struct SettingsRow: View {
    @Environment(\.theme) private var theme
    let icon: String, title: String, sub: String
    @Binding var isOn: Bool
    var body: some View {
        HStack(spacing: 0) {
            // rowLabelGroup is flex: 1 but its text is not shrunk: a long subtitle runs under the switch (as in RN)
            Color.clear.frame(maxWidth: .infinity).frame(height: 34)
                .overlay(alignment: .leading) {
                    HStack(spacing: 0) {
                        Feather(name: icon, size: 18, color: theme.accent).padding(.trailing, 10)
                        RNColumn {
                            Txt(text: title, size: 15, weight: .semibold, color: theme.textPrimary, fill: true)
                            Txt(text: sub, size: 12, color: theme.textMuted, fill: true).padding(.top, 2)
                        }
                        .fixedSize()
                    }
                    .fixedSize()
                }
            RNSwitchTrack(isOn: $isOn, on: UIColor(theme.accent), off: UIColor(theme.surfaceBorder))
                .offset(x: -4, y: -8)   // calibrated on the iOS 26.4 hosted run: the UISwitch sat 4 pt right, 8 pt low of RN's
        }
        .frame(minHeight: 44)
    }
}

struct ActionRow<Label: View>: View {
    var spread = false   // label is icon + text as direct children of a space-between row
    var a11y: String? = nil   // the Pressable's joined label (glyph, text)
    var chevron = false
    @ViewBuilder var label: Label
    @Environment(\.theme) private var theme
    var body: some View {
        HStack(spacing: 0) {
            label.frame(maxWidth: .infinity, alignment: .leading)
            if chevron { Feather(name: "chevron-right", size: 18, color: theme.textMuted) }
        }
        .frame(minHeight: 44)
        .modifier(OptionalPressable(label: a11y))
    }
}

struct OptionalPressable: ViewModifier {
    let label: String?
    func body(content: Content) -> some View {
        if let label { content.rnPressable(label) } else { content }
    }
}

struct InfoRow: View {
    @Environment(\.theme) private var theme
    let label: String, value: String, valueColor: Color
    var body: some View {
        HStack {
            Txt(text: label, size: 14, color: theme.textSecondary)
            Spacer(minLength: 0)
            Txt(text: value, size: 15, weight: .bold, color: valueColor)
        }
        .frame(minHeight: 36)
    }
}

struct SettingsScreen: View {
    @Environment(Store.self) private var store
    @Environment(\.theme) private var theme
    @Environment(Router.self) private var router

    var body: some View {
        @Bindable var store = store
        VStack(spacing: 0) {
            Txt(text: "Settings", size: 28, weight: .heavy, color: theme.textPrimary, kerning: -0.6, fill: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 20).padding(.top, 16).padding(.bottom, 12)
            ScrollView {
                VStack(alignment: .leading, spacing: 8) {
                    SectionTitle(text: "ACCOUNT")
                    CardBox {
                        VStack(alignment: .leading, spacing: 0) {
                            HStack(spacing: 0) {
                                Circle().fill(theme.accentMuted).frame(width: 44, height: 44)
                                    .overlay(Txt(text: String(store.user?.name.first.map { String($0).uppercased() } ?? "G"),
                                                 size: 18, weight: .heavy, color: theme.accent))
                                    .padding(.trailing, 12)
                                VStack(alignment: .leading, spacing: 0) {
                                    Txt(text: store.user?.name ?? "Guest User", size: 16, weight: .bold, color: theme.textPrimary, fill: true)
                                    Txt(text: store.user?.email ?? "guest@local.driftnote", size: 13, color: theme.textMuted, fill: true).padding(.top, 2)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            ActionRow(spread: true, a11y: "\(featherChar("log-out")), Sign Out") {
                                HStack(spacing: 0) {
                                    Feather(name: "log-out", size: 16, color: theme.danger).padding(.trailing, 10)
                                    Spacer(minLength: 0)
                                    Txt(text: "Sign Out", size: 15, weight: .semibold, color: theme.danger)
                                }
                            }
                        }
                    }
                    SectionTitle(text: "APPEARANCE")
                    CardBox {
                        SettingsRow(icon: store.settings.themeMode == "dark" ? "moon" : "sun", title: "Dark Mode",
                                    sub: store.settings.themeMode == "dark" ? "Dark theme active" : "Light theme active",
                                    isOn: Binding(get: { store.settings.themeMode == "dark" },
                                                  set: { store.settings.themeMode = $0 ? "dark" : "light" }))
                    }
                    SectionTitle(text: "FEEDBACK & HAPTICS")
                    CardBox {
                        SettingsRow(icon: "smartphone", title: "Haptic Feedback", sub: "Vibrate on save, delete, and sync events",
                                    isOn: $store.settings.hapticsEnabled)
                    }
                    SectionTitle(text: "SYNCHRONIZATION")
                    CardBox {
                        VStack(spacing: 0) {
                            SettingsRow(icon: "refresh-cw", title: "Auto-Sync Edits", sub: "Push offline queue automatically when online",
                                        isOn: $store.settings.autoSyncEnabled)
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            SettingsRow(icon: "wifi", title: "Wi-Fi Only Sync", sub: "Restrict background sync to Wi-Fi",
                                        isOn: $store.settings.wifiOnlyEnabled)
                        }
                    }
                    SectionTitle(text: "DATA & TRASH")
                    CardBox {
                        VStack(spacing: 0) {
                            InfoRow(label: "Active Notes (SQLite)", value: "\(store.notes.count)", valueColor: theme.accent)
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            InfoRow(label: "Pending Queue Edits", value: "\(store.unsynced.count)", valueColor: theme.pending)
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            Button { router.open("/trash") } label: {
                                ActionRow(chevron: true) {
                                    HStack(spacing: 0) {
                                        Feather(name: "trash-2", size: 16, color: theme.textPrimary).padding(.trailing, 10)
                                        Txt(text: "Trash (\(store.trash.count))", size: 15, weight: .semibold, color: theme.textPrimary)
                                    }
                                }
                            }.buttonStyle(.plain)
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            ActionRow(spread: true, a11y: "\(featherChar("trash")), Empty Trash") {
                                HStack(spacing: 0) {
                                    Feather(name: "trash", size: 16, color: theme.danger).padding(.trailing, 10)
                                    Spacer(minLength: 0)
                                    Txt(text: "Empty Trash", size: 15, weight: .semibold, color: theme.danger)
                                }
                            }
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            ActionRow(spread: true, a11y: "\(featherChar("alert-triangle")), Move All Active Notes to Trash") {
                                HStack(spacing: 0) {
                                    Feather(name: "alert-triangle", size: 16, color: theme.danger).padding(.trailing, 10)
                                    Spacer(minLength: 0)
                                    Txt(text: "Move All Active Notes to Trash", size: 15, weight: .semibold, color: theme.danger)
                                }
                            }
                        }
                    }
                    SectionTitle(text: "DEMOS & TESTING")
                    CardBox {
                        VStack(spacing: 0) {
                            ActionRow(chevron: true) {
                                HStack(spacing: 0) {
                                    Feather(name: "git-merge", size: 16, color: theme.accent).padding(.trailing, 10)
                                    VStack(alignment: .leading, spacing: 0) {
                                        Txt(text: "Simulate Sync Conflict", size: 15, weight: .semibold, color: theme.accent)
                                        Txt(text: "Test the 3-way resolution modal", size: 12, color: theme.textMuted).padding(.top, 2)
                                    }
                                }
                            }
                            Hairline(color: theme.surfaceBorder).padding(.vertical, 12)
                            ActionRow(chevron: true) {
                                HStack(spacing: 0) {
                                    Feather(name: "book-open", size: 16, color: theme.accent).padding(.trailing, 10)
                                    Txt(text: "Replay Onboarding Guide", size: 15, weight: .semibold, color: theme.accent)
                                }
                            }
                        }
                    }
                    SectionTitle(text: "ABOUT")
                    CardBox {
                        VStack(alignment: .leading, spacing: 0) {
                            HStack {
                                Txt(text: "Driftnote", size: 15, weight: .semibold, color: theme.textPrimary)
                                Spacer(minLength: 0)
                                Txt(text: "v1.0.0", size: 12, color: theme.textMuted)
                            }
                            .padding(.bottom, 8)
                            Txt(text: "Local-first note-taking application inspired by Bear and Apple Notes. Built with React Native, TypeScript strict mode, and on-device SQLite persistence.",
                                size: 13, color: theme.textSecondary, lineHeight: 19, fill: true)
                        }
                    }
                }
                .padding(.horizontal, 16)
                .padding(.bottom, 100)
            }
            .scrollIndicators(.hidden)
        }
    }
}
