import SwiftUI
import CoreText

// Port of app/_layout.tsx + app/(tabs)/_layout.tsx: tabs (Notes, Search, Sync, Settings) with
// editor, history and trash pushed over them. `-RwaRoute /editor?id=n1` opens a screen directly.

/// Text rounding of the original (pack rule text.11): Driftnote is on react-native 0.81.5, which rounds a text size up
/// to the pixel grid as it is (no epsilon; RCTTextLayoutManager.mm).
let rnTextRounding: RNTextRounding = .plain

enum Route: Hashable {
    case tab(TabId)
    case editor(String?)
    case history(String)
    case trash

    /// Same paths and query strings as the expo-router routes.
    init?(path raw: String) {
        let parts = raw.split(separator: "?", maxSplits: 1).map(String.init)
        let segs = parts[0].split(separator: "/").map(String.init)
        var query: [String: String] = [:]
        if parts.count > 1 {
            for kv in parts[1].split(separator: "&") {
                let p = kv.split(separator: "=", maxSplits: 1).map(String.init)
                if p.count == 2 { query[p[0]] = p[1] }
            }
        }
        switch segs.first {
        case nil, "(tabs)": self = .tab(.notes)
        case "search": self = .tab(.search)
        case "sync": self = .tab(.sync)
        case "settings": self = .tab(.settings)
        case "editor": self = .editor(query["id"])
        case "history": self = .history(query["id"] ?? "")
        case "trash": self = .trash
        default: return nil
        }
    }
}

@Observable
final class Router {
    var stack: [Route] = [.tab(.notes)]
    var current: Route { stack.last ?? .tab(.notes) }

    init(initial: String? = UserDefaults.standard.string(forKey: "RwaRoute")) {
        if let initial { open(initial, replace: true) }
    }

    /// Strips a `driftnote://` prefix. Opening a tab screen replaces the stack (tabs are siblings).
    func open(_ raw: String, replace: Bool = false) {
        let trimmed = raw.replacingOccurrences(of: #"^[a-z][a-z0-9+.-]*://"#, with: "", options: .regularExpression)
        guard let r = Route(path: trimmed) else { return }
        if case .tab = r { stack = [r] }
        else if replace { stack = [.tab(.notes), r] }
        else { stack.append(r) }
    }
    func back() { if stack.count > 1 { stack.removeLast() } }
}

@main
struct DriftnoteNativeApp: App {
    @State private var store = Store()
    @State private var router = Router()

    init() {
        if let url = Bundle.main.url(forResource: "Feather", withExtension: "ttf") {
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(store).environment(router)
                .environment(\.theme, store.theme)
                .onOpenURL { router.open($0.absoluteString) }
        }
    }
}

struct RootView: View {
    @Environment(\.theme) private var theme
    @Environment(Router.self) private var router

    var body: some View {
        VStack(spacing: 0) {
            switch router.current {
            case .tab(let t):
                Group {
                    switch t {
                    case .notes: NotesScreen()
                    case .search: SearchScreen()
                    case .sync: SyncScreen()
                    case .settings: SettingsScreen()
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                TabBar(active: t)
                    .padding(.bottom, 0)
            case .editor(let id): EditorScreen(noteId: id)
            case .history(let id): HistoryScreen(noteId: id)
            case .trash: TrashScreen()
            }
        }
        .background(theme.background.ignoresSafeArea())
        .ignoresSafeArea(.container, edges: .bottom)
    }
}
