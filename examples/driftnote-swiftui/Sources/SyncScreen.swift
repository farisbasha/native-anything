import SwiftUI

// Port of src/screens/SyncStatusScreen.tsx.

struct SyncScreen: View {
    @Environment(\.theme) private var theme
    @Environment(Store.self) private var store

    var body: some View {
        let unsynced = store.unsynced
        let online = store.isOnline
        let tone = !online ? theme.offline : (!unsynced.isEmpty ? theme.pending : theme.accent)
        let toneBg = !online ? theme.offlineMuted : (!unsynced.isEmpty ? theme.pendingMuted : theme.accentMuted)
        VStack(spacing: 0) {
            Txt(text: "Sync Status", size: 28, weight: .heavy, color: theme.textPrimary, kerning: -0.6, fill: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 20).padding(.top, 16).padding(.bottom, 12)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 0) {
                    Feather(name: online ? "wifi" : "wifi-off", size: 16, color: tone).padding(.trailing, 8)
                    Txt(text: !online ? "Device Offline" : (!unsynced.isEmpty ? "Pending Synchronization" : "All Notes Synced"),
                        size: 16, weight: .bold, color: tone)
                }
                .padding(.bottom, 6)
                Txt(text: !online ? "Your edits are saved locally to SQLite and queued."
                    : (!unsynced.isEmpty ? "\(unsynced.count) note(s) waiting to sync." : "Your local database is fully up to date."),
                    size: 14, color: theme.textSecondary, lineHeight: 20, fill: true)
                    .padding(.bottom, 8)
            }
            .padding(19)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(toneBg, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 16, style: .continuous).strokeBorder(tone, lineWidth: 1))
            .padding(.horizontal, 20).padding(.bottom, 16)

            HStack(spacing: 0) {
                Feather(name: "refresh-cw", size: 16, color: online ? .white : theme.textMuted).padding(.trailing, 8)
                Txt(text: "Sync Now", size: 16, weight: .bold, color: online ? .white : theme.textMuted)
            }
            .frame(maxWidth: .infinity).frame(height: 52)
            .background(online ? theme.accent : theme.surfaceBorder, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .rnPressable("\(featherChar("refresh-cw")), Sync Now")
            .padding(.horizontal, 20).padding(.bottom, 20)

            Txt(text: "PENDING QUEUE (\(unsynced.count))", size: 13, weight: .bold, color: theme.textPrimary, kerning: 0.3, fill: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 20).padding(.bottom, 12)

            ScrollView {
                VStack(spacing: 0) {
                    if unsynced.isEmpty {
                        VStack(spacing: 0) {
                            Feather(name: "check", size: 24, color: theme.synced)
                                .frame(width: 56, height: 56).background(theme.surfaceBorder, in: Circle()).padding(.bottom, 12)
                            Txt(text: "Queue is Empty", size: 17, weight: .bold, color: theme.textPrimary).padding(.bottom, 4)
                            Txt(text: "No unsynced edits pending. Everything is safely backed up.", size: 13,
                                color: theme.textMuted, lineHeight: 18, align: .center, fill: true)
                        }
                        .padding(.vertical, 48).padding(.horizontal, 32)
                    }
                    ForEach(unsynced) { n in
                        HStack(spacing: 0) {
                            VStack(alignment: .leading, spacing: 0) {
                                HStack(spacing: 0) {
                                    SyncDot(isSynced: false, isOnline: online, size: 8)
                                    Txt(text: n.title.isEmpty ? "Untitled Note" : n.title, size: 15, weight: .bold, color: theme.textPrimary, lines: 1, fill: true)
                                }
                                .padding(.bottom, 4)
                                Txt(text: "Updated \(formatRelativeTime(n.updated_at))", size: 12, color: theme.textMuted, fill: true)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading).padding(.trailing, 12)
                            HStack(spacing: 0) {
                                Feather(name: "refresh-cw", size: 14, color: online ? .white : theme.textMuted).padding(.trailing, 6)
                                Txt(text: "Retry", size: 13, weight: .bold, color: online ? .white : theme.textMuted)
                            }
                            .padding(.horizontal, 12).frame(minHeight: 44)
                            .background(online ? theme.accent : theme.surfaceBorder, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .rnPressable("Retry sync")
                        }
                        .padding(15)
                        .background(theme.surface, in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                        .overlay(RoundedRectangle(cornerRadius: 14, style: .continuous).strokeBorder(theme.surfaceBorder, lineWidth: 1))
                        .padding(.bottom, 10)
                    }
                }
                .padding(.horizontal, 20)
            }
            .scrollIndicators(.hidden)
        }
    }
}
