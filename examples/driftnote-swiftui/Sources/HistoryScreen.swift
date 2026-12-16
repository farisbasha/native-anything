import SwiftUI

// Port of src/screens/VersionHistoryScreen.tsx (list only; the preview modal is not ported).

struct HistoryScreen: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store
    let noteId: String

    var body: some View {
        let note = store.notes.first { $0.id == noteId }
        let versions = note?.version_history ?? []
        VStack(spacing: 0) {
            NavBar(back: "Editor", title: "Version History", backSize: 15, backWeight: .semibold)
                .background(theme.surface)
            VStack(alignment: .leading, spacing: 0) {
                Txt(text: (note?.title.isEmpty ?? true) ? "Untitled Note" : note!.title, size: 20, weight: .heavy,
                    color: theme.textPrimary, kerning: -0.4, lines: 1, fill: true).padding(.bottom, 4)
                Txt(text: "\(versions.count) immutable snapshot(s) in local SQLite", size: 13, weight: .medium, color: theme.textMuted, fill: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(.horizontal, 20).padding(.vertical, 14)
            ScrollView {
                VStack(spacing: 12) {
                    ForEach(Array(versions.enumerated()), id: \.element.id) { i, v in
                        let cur = i == 0
                        CardBox(radius: 14, padding: 16) {
                            VStack(alignment: .leading, spacing: 0) {
                                HStack(spacing: 0) {
                                    HStack(spacing: 8) {
                                        Txt(text: cur ? "Current" : "v\(versions.count - i)", size: 11, weight: .bold,
                                            color: cur ? theme.accent : theme.textSecondary)
                                            .padding(.horizontal, 8).padding(.vertical, 3)
                                            .background(cur ? theme.accentMuted : theme.surfaceBorder, in: RoundedRectangle(cornerRadius: 6, style: .continuous))
                                        Txt(text: formatRelativeTime(v.timestamp), size: 12, weight: .medium, color: theme.textMuted)
                                    }
                                    Spacer(minLength: 0)
                                    HStack(spacing: 0) {
                                        Feather(name: "eye", size: 14, color: theme.accent).padding(.trailing, 4)
                                        Txt(text: "Preview", size: 13, weight: .semibold, color: theme.accent)
                                    }.frame(minWidth: 44, minHeight: 44, alignment: .trailing)
                                    .rnPressable("Preview snapshot")
                                }
                                .padding(.bottom, 10)
                                Txt(text: v.title.isEmpty ? "Untitled Snapshot" : v.title, size: 16, weight: .bold,
                                    color: theme.textPrimary, lines: 1, fill: true).padding(.bottom, 6)
                                Txt(text: v.body.isEmpty ? "Empty content" : v.body, size: 14, color: theme.textSecondary,
                                    lineHeight: 20, lines: 2, fill: true).padding(.bottom, 12)
                                Hairline(color: theme.surfaceBorder)
                                HStack(spacing: 0) {
                                    Feather(name: "rotate-ccw", size: 14, color: theme.accent).padding(.trailing, 6)
                                    Txt(text: "Restore this snapshot", size: 13, weight: .bold, color: theme.accent)
                                }
                                .frame(maxWidth: .infinity).frame(height: 40)
                                .background(theme.accentMuted, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                                .rnPressable("Restore snapshot")
                                .padding(.top, 12)
                            }
                        }
                    }
                }
                .padding(.horizontal, 16).padding(.bottom, 40)
            }
            .scrollIndicators(.hidden)
        }
    }
}
