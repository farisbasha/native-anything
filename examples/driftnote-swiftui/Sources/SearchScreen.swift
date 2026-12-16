import SwiftUI

// Port of src/screens/SearchScreen.tsx (query empty, filter All; recent searches from settings).

struct SearchScreen: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store
    @State private var query = ""
    @State private var filter = "All"
    private let filters = ["All", "Synced", "Pending", "Offline"]

    var body: some View {
        let q = query.trimmingCharacters(in: .whitespaces).lowercased()
        let results = store.notes.filter { n in
            if !q.isEmpty && !n.title.lowercased().contains(q) && !n.body.lowercased().contains(q) { return false }
            switch filter {
            case "Synced": return n.is_synced && store.isOnline
            case "Pending": return !n.is_synced && store.isOnline
            case "Offline": return !store.isOnline || !n.is_synced
            default: return true
            }
        }
        VStack(spacing: 0) {
            Txt(text: "Search", size: 28, weight: .heavy, color: theme.textPrimary, kerning: -0.6, fill: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 20).padding(.top, 16).padding(.bottom, 10)
            HStack(spacing: 0) {
                Feather(name: "search", size: 18, color: theme.textMuted).padding(.trailing, 8)
                RNTextInput(text: $query, placeholder: "Search titles or content...", font: rnFont(15),
                            color: UIColor(theme.textPrimary), placeholderColor: UIColor(theme.textMuted), horizontalPadding: 0)
                    .frame(maxWidth: .infinity).frame(maxHeight: .infinity)
                if !query.isEmpty {
                    Feather(name: "x-circle", size: 16, color: theme.textMuted).frame(minWidth: 44, minHeight: 44)
                }
            }
            .padding(.horizontal, 13).frame(height: 48)
            .background(theme.surface, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 12, style: .continuous).strokeBorder(theme.surfaceBorder, lineWidth: 1))
            .padding(.horizontal, 16).padding(.bottom, 12)

            HStack(spacing: 8) {
                ForEach(filters, id: \.self) { f in
                    let sel = f == filter
                    Txt(text: f, size: 13, weight: .semibold, color: sel ? .white : theme.textSecondary)
                        .padding(.horizontal, 15).frame(height: 36)
                        .background(sel ? theme.accent : theme.surface, in: Capsule())
                        .overlay(Capsule().strokeBorder(sel ? theme.accent : theme.surfaceBorder, lineWidth: 1))
                        .rnPressable(f)
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 16).padding(.bottom, 12)

            if query.isEmpty && !store.settings.recentSearches.isEmpty {
                VStack(alignment: .leading, spacing: 0) {
                    HStack {
                        Txt(text: "RECENT SEARCHES", size: 13, weight: .bold, color: theme.textMuted, kerning: 0.3)
                        Spacer(minLength: 0)
                        Txt(text: "Clear", size: 13, weight: .semibold, color: theme.accent).frame(minHeight: 32).rnPressable("Clear")
                    }
                    .padding(.bottom, 8)
                    HStack(spacing: 8) {
                        ForEach(store.settings.recentSearches, id: \.self) { s in
                            HStack(spacing: 0) {
                                Feather(name: "clock", size: 12, color: theme.textMuted).padding(.trailing, 6)
                                Txt(text: s, size: 13, weight: .medium, color: theme.textSecondary)
                            }
                            .padding(.horizontal, 13).frame(height: 34)
                            .background(theme.surface, in: Capsule())
                            .overlay(Capsule().strokeBorder(theme.surfaceBorder, lineWidth: 1))
                            .rnPressable("\(featherChar("clock")), \(s)")
                        }
                        Spacer(minLength: 0)
                    }
                }
                .padding(.horizontal, 16).padding(.bottom, 16)
            }

            ScrollView {
                VStack(spacing: 10) {
                    ForEach(results) { n in
                        CardBox(radius: 12, padding: 14) {
                            VStack(alignment: .leading, spacing: 0) {
                                HStack(spacing: 0) {
                                    Txt(text: n.title.isEmpty ? "Untitled Note" : n.title, size: 16, weight: .bold,
                                        color: theme.textPrimary, lines: 1, fill: true).padding(.trailing, 8)
                                    SyncDot(isSynced: n.is_synced, isOnline: store.isOnline, size: 7)
                                }
                                .padding(.bottom, 6)
                                Txt(text: n.body.isEmpty ? "Empty note..." : n.body, size: 14, color: theme.textSecondary,
                                    lineHeight: 20, lines: 2, fill: true)
                            }
                        }
                        .rnPressable("\(n.title.isEmpty ? "Untitled Note" : n.title), \(n.body.isEmpty ? "Empty note..." : n.body)")
                    }
                }
                .padding(.horizontal, 16)
            }
            .scrollIndicators(.hidden)
        }
    }
}
