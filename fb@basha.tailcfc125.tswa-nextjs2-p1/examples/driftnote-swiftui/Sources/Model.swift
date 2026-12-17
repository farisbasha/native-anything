import Foundation
import SwiftUI

// Port of src/types/note.ts, src/store/*, src/services/{db,network,storage}.ts.
// The original keeps notes in expo-sqlite and settings/auth in AsyncStorage; the port keeps the same
// fields as JSON in Documents (notes.json, settings.json, auth.json). Sync is a local stub in both.

struct NoteVersion: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var body: String
    var timestamp: String
}

struct Note: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var body: String
    var created_at: String
    var updated_at: String
    var is_synced: Bool
    var is_deleted: Bool
    var is_pinned: Bool
    var version_history: [NoteVersion]

    var wordCount: Int { body.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? 0 : body.split(whereSeparator: \.isWhitespace).count }
}

struct Settings: Codable {
    var themeMode = "light"
    var autoSyncEnabled = true
    var wifiOnlyEnabled = false
    var hapticsEnabled = true
    var recentSearches: [String] = []
}

struct UserProfile: Codable { var name: String; var email: String }

private let isoParser: ISO8601DateFormatter = {
    let f = ISO8601DateFormatter()
    f.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    return f
}()

func parseISO(_ s: String) -> Date? { isoParser.date(from: s) ?? ISO8601DateFormatter().date(from: s) }

/// NoteCard.formatRelativeTime
func formatRelativeTime(_ iso: String, now: Date = Date()) -> String {
    guard let date = parseISO(iso) else { return iso }
    let secs = Int(now.timeIntervalSince(date).rounded(.down))
    if secs < 60 { return "just now" }
    let mins = secs / 60
    if mins < 60 { return "\(mins)m ago" }
    let hours = mins / 60
    if hours < 24 { return "\(hours)h ago" }
    let days = hours / 24
    if days < 7 { return "\(days)d ago" }
    let f = DateFormatter()
    f.locale = Locale.current
    f.setLocalizedDateFormatFromTemplate("MMMd")
    return f.string(from: date)
}

@Observable
final class Store {
    var notes: [Note] = []
    var trash: [Note] = []
    var settings = Settings()
    var user: UserProfile? = nil
    var isOnline = true
    var layoutMode = "list"

    var theme: Theme { settings.themeMode == "dark" ? .dark : .light }
    var unsynced: [Note] { notes.filter { !$0.is_synced } }
    var syncStatus: String { !isOnline ? "Offline" : (unsynced.isEmpty ? "Synced" : "Pending sync") }

    init() {
        let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
        func load<T: Decodable>(_ type: T.Type, _ file: String) -> T? {
            guard let d = try? Data(contentsOf: docs.appendingPathComponent(file)) else { return nil }
            return try? JSONDecoder().decode(T.self, from: d)
        }
        let all = load([Note].self, "notes.json") ?? []
        let order: (Note, Note) -> Bool = { a, b in
            if a.is_pinned != b.is_pinned { return a.is_pinned }
            return a.updated_at > b.updated_at
        }
        notes = all.filter { !$0.is_deleted }.sorted(by: order)
        trash = all.filter { $0.is_deleted }.sorted { $0.updated_at > $1.updated_at }
        settings = load(Settings.self, "settings.json") ?? Settings()
        user = load(UserProfile.self, "auth.json")
    }
}
