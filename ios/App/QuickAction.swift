import Foundation

/// The Home Screen quick actions (#99): the three glasses of the web manifest's shortcuts. The items
/// themselves are in ios/project.json, and each names its glass by its type.
enum QuickAction {
    /// The glass's length in seconds, by the item's type. A check in tools/test holds it against the
    /// items of the spec and the shortcuts of manifest.json.
    static let seconds: [String: Int] = [
        "glass.300": 300,
        "glass.900": 900,
        "glass.1800": 1800
    ]

    /// The length in ms, as the page's quickAction() takes it. Any other type is no quick action of this app's.
    static func durationMs(ofType type: String) -> Int? {
        guard let seconds = seconds[type] else { return nil }
        return seconds * 1000
    }

    /// The page's address for a launch with that glass: "?t=" and the seconds, as the manifest's shortcuts have it.
    static func address(durationMs: Int) -> URL {
        return URL(string: Origin.address + "?t=" + String(durationMs / 1000))!
    }
}
