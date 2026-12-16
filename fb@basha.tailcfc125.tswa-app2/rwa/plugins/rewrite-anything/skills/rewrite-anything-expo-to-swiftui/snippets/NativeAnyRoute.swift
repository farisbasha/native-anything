import SwiftUI

// Lets `nativeany parity` open any screen without a deep-link prompt:
// it launches the app with `-NativeAnyRoute /habit/h1`, which lands in UserDefaults.
// Map the same paths as the original app's routes (expo-router file paths or linking config).

enum Route: Hashable {
    case settings
    case detail(String)

    init?(path: String) {
        let parts = path.split(separator: "/").map(String.init)
        switch (parts.first, parts.count) {
        case ("settings", 1): self = .settings
        case ("detail", 2): self = .detail(parts[1])
        default: return nil
        }
    }
}

@Observable
final class Router {
    var path: [Route] = []

    init(initial: String? = UserDefaults.standard.string(forKey: "NativeAnyRoute")) {
        if let initial { open(initial) }
    }

    /// Also call this from `.onOpenURL` so real deep links keep working.
    func open(_ raw: String) {
        let trimmed = raw.replacingOccurrences(of: #"^[a-z][a-z0-9+.-]*://"#, with: "", options: .regularExpression)
        path = Route(path: trimmed).map { [$0] } ?? []
    }
}

// In the App:
//   @State private var router = Router()
//   NavigationStack(path: $router.path) { HomeScreen().navigationDestination(for: Route.self) { … } }
//     .onOpenURL { router.open($0.absoluteString) }
