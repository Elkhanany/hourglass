import Foundation

/// The shell's copy of the page's settings (bridge design 4.4): the text of the last `settings`
/// message, kept as it came and given back at the next load. The page's own storage stays the
/// page's; the shell never writes it.
struct SettingsMirror {
    static let key = "hourglass.settings"

    /// The most characters the page takes back (bridge design 3), counted as JavaScript counts them.
    static let longest = 100_000

    private let defaults: UserDefaults

    init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    /// The text kept, or nil. A damaged one counts as none: the page would refuse the whole native mode object for it.
    var kept: String? {
        guard let json = defaults.string(forKey: SettingsMirror.key), SettingsMirror.isSound(json) else { return nil }
        return json
    }

    func keep(_ json: String) {
        defaults.set(json, forKey: SettingsMirror.key)
    }

    /// Whether the text is the JSON of one object, and not too long.
    static func isSound(_ json: String) -> Bool {
        guard json.utf16.count <= longest else { return false }
        let value = try? JSONSerialization.jsonObject(with: Data(json.utf8), options: [])
        return value is [String: Any]
    }
}
