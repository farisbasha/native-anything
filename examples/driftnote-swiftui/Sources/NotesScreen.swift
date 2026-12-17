import SwiftUI

// Port of src/screens/NotesListScreen.tsx and src/components/NoteCard.tsx.

struct NoteCard: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store
    let note: Note
    var isGrid = false
    var body: some View {
        CardBox(radius: 14, padding: 16) {
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 0) {
                    HStack(spacing: 0) {
                        if note.is_pinned { Feather(name: "bookmark", size: 13, color: theme.accent).padding(.trailing, 6) }
                        Txt(text: note.title.isEmpty ? "Untitled Note" : note.title, size: 16, weight: .bold,
                            color: theme.textPrimary, kerning: -0.3, lines: 1, fill: true)
                    }
                    .padding(.trailing, 10)
                    SyncDot(isSynced: note.is_synced, isOnline: store.isOnline, size: 8)
                }
                .padding(.bottom, 6)
                Txt(text: note.body.isEmpty ? "Empty note..." : note.body, size: 14, color: theme.textSecondary,
                    lineHeight: 20, lines: isGrid ? 3 : 2, fill: true)
                    .padding(.bottom, 12)
                HStack(spacing: 0) {
                    Txt(text: formatRelativeTime(note.updated_at), size: 12, weight: .medium, color: theme.textMuted)
                    Spacer(minLength: 0)
                    HStack(spacing: 8) {
                        Txt(text: "\(note.wordCount) \(note.wordCount == 1 ? "word" : "words")", size: 12, color: theme.textMuted)
                        if !note.version_history.isEmpty {
                            Txt(text: "v\(note.version_history.count)", size: 10, weight: .bold, color: theme.accent)
                                .padding(.horizontal, 6).padding(.vertical, 2)
                                .background(theme.accentMuted, in: RoundedRectangle(cornerRadius: 6, style: .circular))
                        }
                    }
                }
            }
        }
        .padding(.bottom, 10)
    }
}

struct NotesScreen: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router

    var body: some View {
        let pinned = store.notes.filter { $0.is_pinned }
        let rest = store.notes.filter { !$0.is_pinned }
        ZStack(alignment: .bottomTrailing) {
            VStack(spacing: 0) {
                VStack(spacing: 0) {
                    HStack(spacing: 0) {
                        RNColumn {
                            Txt(text: "Driftnote", size: 22, weight: .heavy, color: theme.textPrimary, kerning: -0.5)
                            Txt(text: "\(store.notes.count) \(store.notes.count == 1 ? "Note" : "Notes")", size: 12, weight: .medium,
                                color: theme.textMuted, fill: true).padding(.top, 2)
                        }.fixedSize()
                        Spacer(minLength: 0)
                        HStack(spacing: 8) {
                            Feather(name: store.layoutMode == "list" ? "grid" : "list", size: 18, color: theme.textPrimary)
                                .frame(width: 44, height: 44)
                                .overlay(RoundedRectangle(cornerRadius: 12, style: .circular).strokeBorder(theme.surfaceBorder, lineWidth: 1))
                                .rnPressable("Toggle list and grid layout")
                            HStack(spacing: 0) {
                                SyncDot(isSynced: store.syncStatus == "Synced", isOnline: store.isOnline, size: 7)
                                Txt(text: store.syncStatus, size: 12, weight: .semibold, color: theme.textSecondary).padding(.leading, 6)
                            }
                            .padding(.horizontal, 12).frame(height: 36)
                            .background(theme.surfaceBorder, in: RoundedRectangle(cornerRadius: 12, style: .circular))
                            .rnPressable(store.syncStatus)
                        }
                    }
                    .padding(.horizontal, 20).padding(.vertical, 14)
                    Hairline(color: theme.surfaceBorder, width: 1)
                }
                .background(theme.surface)
                ScrollView {
                    VStack(alignment: .leading, spacing: 0) {
                        if !pinned.isEmpty {
                            HStack(spacing: 6) {
                                Feather(name: "bookmark", size: 14, color: theme.accent)
                                Txt(text: "PINNED (\(pinned.count))", size: 13, weight: .bold, color: theme.accent, kerning: 0.3)
                            }
                            .padding(.bottom, 8)
                            ForEach(pinned) { n in Button { router.open("/editor?id=\(n.id)") } label: { NoteCard(note: n) }.buttonStyle(.plain) }
                            if !rest.isEmpty {
                                Txt(text: "NOTES", size: 13, weight: .bold, color: theme.textMuted, kerning: 0.3)
                                    .padding(.top, 16).padding(.bottom, 8 + 8)   // + sectionsWrapper marginBottom 8
                            } else {
                                Color.clear.frame(height: 8)
                            }
                        }
                        ForEach(rest) { n in Button { router.open("/editor?id=\(n.id)") } label: { NoteCard(note: n) }.buttonStyle(.plain) }
                    }
                    .padding(16)
                }
                .scrollIndicators(.hidden)
            }
            Feather(name: "plus", size: 24, color: .white)
                .frame(width: 56, height: 56)
                // the shadow belongs to the circle only (RN draws it from the view's own background): on the whole group the "+" glyph cast one onto the fill
                .background(Circle().fill(theme.accent).shadow(color: .black.opacity(0.25), radius: 4, x: 0, y: 4))
                .rnPressable("Create note")
                .padding(.trailing, 20).padding(.bottom, 34 + 20)   // max(insets.bottom + 20, 24)
        }
    }
}
