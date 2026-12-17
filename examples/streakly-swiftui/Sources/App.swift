import SwiftUI

// Port of src/app/_layout.tsx: a stack with Today at the root and pages pushed over it.

/// Text rounding of the original (pack rule text.11): Streakly is on react-native 0.88.1, which adds 0.001 pt before
/// rounding a text size up to the pixel grid.
let rnTextRounding: RNTextRounding = .epsilon

enum Route: Hashable {
    case settings, new, habit(String), edit(String)

    /// Same paths as the expo-router routes (`/habit/[id]`, …).
    init?(path: String) {
        let parts = path.split(separator: "/").map(String.init)
        switch (parts.first, parts.count) {
        case ("settings", 1): self = .settings
        case ("new", 1): self = .new
        case ("habit", 2): self = .habit(parts[1])
        case ("edit", 2): self = .edit(parts[1])
        default: return nil
        }
    }
}

@Observable
final class Router {
    var path: [Route] = []

    init(initial: String? = UserDefaults.standard.string(forKey: "RwaRoute")) {
        if let initial { open(initial) }
    }

    /// `-RwaRoute /habit/h1` (used by `rwa prove`) or a `streaklynative://` link.
    func open(_ raw: String) {
        let trimmed = raw.replacingOccurrences(of: "streaklynative://", with: "")
        path = Route(path: trimmed).map { [$0] } ?? []
    }

    func back() { if !path.isEmpty { path.removeLast() } }
    func push(_ r: Route) { path.append(r) }
}

/// `useTheme()` in the original: `Colors[useColorScheme() === 'dark' ? 'dark' : 'light']`, following the system appearance.
private struct SystemTheme: ViewModifier {
    @Environment(\.colorScheme) private var scheme
    func body(content: Content) -> some View {
        content.environment(\.theme, scheme == .dark ? .dark : .light)
    }
}

extension View {
    func themedBySystem() -> some View { modifier(SystemTheme()) }
}

@main
struct StreaklyNativeApp: App {
    @State private var store = HabitStore()
    @State private var router = Router()

    var body: some Scene {
        WindowGroup {
            @Bindable var router = router
            NavigationStack(path: $router.path) {
                TodayScreen()
                    .toolbar(.hidden, for: .navigationBar)
                    .navigationDestination(for: Route.self) { route in
                        switch route {
                        case .settings: SettingsScreen()
                        case .new: HabitEditorScreen(habitId: nil)
                        case .habit(let id): HabitDetailScreen(habitId: id)
                        case .edit(let id): HabitEditorScreen(habitId: id)
                        }
                    }
            }
            .environment(store)
            .environment(router)
            .themedBySystem()
            .onOpenURL { router.open($0.absoluteString) }
        }
    }
}
