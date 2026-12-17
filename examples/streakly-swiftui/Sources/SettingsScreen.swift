import SwiftUI

// Port of src/components/settings-screen.tsx.

struct SettingsScreen: View {
    @Environment(\.theme) private var theme
    @Environment(HabitStore.self) private var store
    @State private var themePref = "system"
    @State private var privacyOpen = false

    var body: some View {
        @Bindable var store = store
        Screen(title: "Settings") {
            PageScroll {
                Card {
                    SectionLabel("Appearance")
                    Segmented(options: [("system", "System"), ("light", "Light"), ("dark", "Dark")], value: $themePref)
                }

                Card {
                    HStack(spacing: Spacing.three) {
                        VStack(alignment: .leading, spacing: 0) {
                            Txt("Reminders", .button)
                            Txt(store.remindersEnabled ? "Habits with reminders will notify you" : "All reminders are paused",
                                .note, color: theme.textSecondary)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        RNSwitch(isOn: $store.remindersEnabled, tint: theme.tint)
                    }
                    Divider().overlay(theme.backgroundSelected).padding(.vertical, Spacing.two)
                    SettingsRow(label: "System notification settings") {}
                }

                Card {
                    SectionLabel("About")
                    HStack {
                        Txt("Version")
                        Spacer()
                        Txt("1.0.0", color: theme.textSecondary)
                    }
                    .padding(.vertical, Spacing.two)
                    Divider().overlay(theme.backgroundSelected).padding(.vertical, Spacing.two)
                    SettingsRow(label: "Privacy", open: privacyOpen) { privacyOpen.toggle() }
                    if privacyOpen {
                        Txt("Streakly keeps your habits, history and reminders only on this device. Nothing is sent to a server, there are no accounts and no tracking. Uninstalling the app deletes your data.",
                            .note, color: theme.textSecondary, weight: .regular)
                            .padding(.top, Spacing.one)
                            .padding(.bottom, Spacing.two)
                    }
                }
            }
        }
    }
}

private struct SettingsRow: View {
    @Environment(\.theme) private var theme
    let label: String
    var open = false
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack {
                Txt(label).frame(maxWidth: .infinity, alignment: .leading)
                // `chevron: { fontSize: 22, lineHeight: 24 }`: 73 px tall at 3x, not 72 (rule text.11); never a fixed frame
                RNText(text: "›", font: .systemFont(ofSize: 22), color: UIColor(theme.textSecondary), lineHeight: 24)
                    .fixedSize()
                    .rotationEffect(.degrees(open ? 90 : 0))
            }
            .padding(.vertical, Spacing.two)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}
