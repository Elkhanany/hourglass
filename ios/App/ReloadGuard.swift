import Foundation

/// Keeps a page that ends again and again from being loaded for ever: three reloads within a
/// minute, and no more until the person asks (#91).
struct ReloadGuard {
    static let most = 3
    static let window: TimeInterval = 60

    private var reloads: [Date] = []

    /// Whether the page may be loaded again now. A yes is counted.
    mutating func allowsReload(at now: Date) -> Bool {
        reloads = reloads.filter { abs(now.timeIntervalSince($0)) < ReloadGuard.window }
        if reloads.count >= ReloadGuard.most { return false }
        reloads.append(now)
        return true
    }
}
