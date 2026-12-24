import Foundation

/// The four settings that say whether the bowl is heard, read from the text the shell keeps
/// (SettingsMirror), and the page's own rule for it (ringsHeard() in app.js). The names, the defaults
/// and the checks are those of app/settings.js: a setting that is missing or of another type has its
/// default, as in the page, and so has a bowl's level out of its range. check-ios holds the two together.
struct BowlSettings: Decodable {
    var chime = true
    var muted = false
    var volume = 0.8
    var bowlLevel = 1.0

    /// The bowl's levels the page takes.
    static let bowlLevels = 0.0...2.0

    private enum Key: String, CodingKey {
        case chime, muted, volume, bowlLevel
    }

    /// The page's defaults.
    init() {}

    /// (The decoder takes no number for a boolean and no boolean for a number, as the page does not.)
    init(from decoder: any Decoder) throws {
        let kept = try decoder.container(keyedBy: Key.self)
        if let value = try? kept.decode(Bool.self, forKey: .chime) { chime = value }
        if let value = try? kept.decode(Bool.self, forKey: .muted) { muted = value }
        if let value = try? kept.decode(Double.self, forKey: .volume) { volume = value }
        if let value = try? kept.decode(Double.self, forKey: .bowlLevel), BowlSettings.bowlLevels.contains(value) { bowlLevel = value }
    }

    /// The page would ring its bowl, at the end of a glass and at a phase end alike.
    var isHeard: Bool {
        return chime && !muted && volume > 0 && bowlLevel > 0
    }

    /// Whether the bowl is heard by the settings in this text. No text, or a damaged one: the page's defaults.
    static func isHeard(in json: String?) -> Bool {
        let kept = json.flatMap { try? JSONDecoder().decode(BowlSettings.self, from: Data($0.utf8)) }
        return (kept ?? BowlSettings()).isHeard
    }
}
