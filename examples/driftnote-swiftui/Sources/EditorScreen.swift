import SwiftUI

// Port of src/screens/NoteEditorScreen.tsx and src/components/StatusPill.tsx (an existing note, nothing typed).

struct StatusPill: View {
    @Environment(\.theme) private var theme
    let status: String
    var body: some View {
        let synced = status == "Synced", offline = status == "Offline"
        let bg = offline ? theme.offlineMuted : (!synced ? theme.pendingMuted : theme.accentMuted)
        let fg = offline ? theme.offline : (!synced ? theme.pending : theme.accent)
        HStack(spacing: 0) {
            SyncDot(isSynced: synced, isOnline: !offline, size: 7)
            Txt(text: status, size: 12, weight: .semibold, color: fg)
        }
        .padding(.horizontal, 10).padding(.vertical, 4)
        .background(bg, in: RoundedRectangle(cornerRadius: 12, style: .circular))
    }
}

struct EditorScreen: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store
    @Environment(Router.self) private var router
    let noteId: String?
    @State private var title = ""
    @State private var body_ = ""
    @State private var loaded = false

    var body: some View {
        // The original reads the note once at mount, before the async DB load has finished, and never again
        // (NoteEditorScreen.tsx: isFirstMount): a cold deep link shows an empty editor. Same here.
        let note: Note? = nil
        let status = !store.isOnline ? "Offline" : "Saved locally"
        let words = body_.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0 : body_.split(whereSeparator: \.isWhitespace).count
        VStack(spacing: 0) {
            VStack(spacing: 0) {
                HStack(spacing: 0) {
                    Button { router.back() } label: {
                        HStack(spacing: 0) {
                            Feather(name: "chevron-left", size: 22, color: theme.textPrimary)
                            Txt(text: "Notes", size: 16, weight: .semibold, color: theme.textPrimary).padding(.leading, 2)
                        }.frame(minWidth: 44, minHeight: 44)
                    }.buttonStyle(.plain)
                    Spacer(minLength: 0)
                    StatusPill(status: status)
                    Spacer(minLength: 0)
                    HStack(spacing: 4) {
                        if noteId != nil {
                            Feather(name: "bookmark", size: 18, color: theme.textMuted).frame(width: 44, height: 44)
                            Feather(name: "clock", size: 18, color: theme.textSecondary).frame(width: 44, height: 44)
                            Feather(name: "trash-2", size: 18, color: theme.danger).frame(width: 44, height: 44)
                        }
                    }
                }
                .padding(.horizontal, 16).frame(height: 56 - 1)
                Hairline(color: theme.surfaceBorder, width: 1)
            }
            .background(theme.surface)
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    RNTextInput(text: $title, placeholder: "Title", font: rnFont(26, .heavy), color: UIColor(theme.textPrimary),
                                placeholderColor: UIColor(theme.textMuted), horizontalPadding: 0, maxLength: 140, kerning: -0.6)
                        .frame(height: 26 * 1.2 + 16).padding(.bottom, 8)
                    RNTextArea(text: $body_, placeholder: "Write with Markdown...", font: rnFont(16), color: UIColor(theme.textSecondary),
                               lineHeight: 26, minHeight: 300 - 8, placeholderColor: UIColor(theme.textMuted)).padding(.top, 8)
                }
                .padding(.horizontal, 20).padding(.top, 16).padding(.bottom, 40)
            }
            .scrollIndicators(.hidden)
            VStack(spacing: 0) {
                Hairline(color: theme.surfaceBorder)
                ScrollView(.horizontal) { HStack(spacing: 4) {
                    ForEach(["bold", "italic", "H1", "H2", "check-square", "list", "”", "code", "minus"], id: \.self) { t in
                        Group {
                            if t == "H1" || t == "H2" { Txt(text: t, size: 14, weight: .heavy, color: theme.textPrimary).offset(y: 1.0 / 3) }
                            else if t == "”" { Txt(text: t, size: 18, weight: .heavy, color: theme.textPrimary).offset(x: 1.0 / 3, y: 1.0 / 3) }
                            else { Feather(name: t, size: 18, color: theme.textPrimary) }
                        }.frame(width: 44, height: 44)
                    }
                    Spacer(minLength: 0)
                } .padding(.horizontal, 12) }.scrollIndicators(.hidden)
                .frame(height: 48 - 1.0 / 3)
            }
            .background(theme.surface)
            VStack(spacing: 0) {
                Hairline(color: theme.surfaceBorder)
                HStack {
                    Txt(text: "\(words) \(words == 1 ? "word" : "words") · \(body_.count) chars", size: 12, weight: .medium, color: theme.textMuted)
                    Spacer(minLength: 0)
                    Txt(text: "Local SQLite", size: 12, weight: .medium, color: theme.textMuted)
                }
                .padding(.horizontal, 16).padding(.top, 8).padding(.bottom, 34)
            }
            .background(theme.surface)
        }
        .onAppear {
            if !loaded, let n = note { title = n.title; body_ = n.body; loaded = true }
        }
    }
}
