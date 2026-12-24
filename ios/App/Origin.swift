import Foundation

/// The page's origin, for good. The page's storage (its settings, the running glass) belongs to
/// this scheme and host: another one would start every person from empty (#89).
enum Origin {
    /// The one place that holds it. A check in tools/test pins the string.
    static let address = "app://hourglass/"

    static let url = URL(string: address)!
    static let scheme = url.scheme!
    static let host = url.host!

    /// Where an address may go.
    enum Destination: Equatable {
        /// The page's own origin: the web view loads it.
        case page
        /// A link out: refused in the web view, and handed to the system.
        case system
        /// Anything else: refused, and opened nowhere.
        case nowhere
    }

    /// Whether the address is of the page's own origin.
    static func holds(_ url: URL) -> Bool {
        return url.scheme?.lowercased() == scheme && url.host?.lowercased() == host && url.port == nil
    }

    static func destination(of url: URL) -> Destination {
        if holds(url) { return .page }
        switch url.scheme?.lowercased() {
        case "https", "mailto": return .system
        default: return .nowhere
        }
    }
}
