import Foundation

/// A message from the page (bridge design 4), read and checked. Nothing in it is trusted: one of a
/// type or a version the shell does not know, or with a field that is wrong, is no message.
enum PageMessage: Equatable {
    case session(GlassSession)
    case buzz(pattern: [Int], endAt: Int?)
    case look(Look)
    case settings(json: String)

    static func read(_ body: Any) -> PageMessage? {
        guard let message = body as? [String: Any],
              let type = message["type"] as? String,
              Field.whole(message["v"]) == NativeMode.contract else { return nil }
        switch type {
        case "session":
            return GlassSession(message: message).map { PageMessage.session($0) }
        case "buzz":
            return readBuzz(message)
        case "look":
            return readLook(message)
        case "settings":
            guard let json = message["json"] as? String, SettingsMirror.isSound(json) else { return nil }
            return .settings(json: json)
        default:
            return nil
        }
    }

    private static func readBuzz(_ message: [String: Any]) -> PageMessage? {
        guard let list = message["pattern"] as? [Any], [1, 3, 5].contains(list.count) else { return nil }
        var pattern: [Int] = []
        for item in list {
            guard let length = Field.whole(item), length >= 0 else { return nil }
            pattern.append(length)
        }
        guard let value = message["endAt"] else { return .buzz(pattern: pattern, endAt: nil) }
        guard let endAt = Field.whole(value), endAt > 0 else { return nil }
        return .buzz(pattern: pattern, endAt: endAt)
    }

    private static func readLook(_ message: [String: Any]) -> PageMessage? {
        guard let name = (message["look"] as? String).flatMap({ Look.Name(rawValue: $0) }),
              let background = message["background"] as? String,
              NativeMode.matches(background, "#[0-9a-fA-F]{6}") else { return nil }
        return .look(Look(name: name, background: background))
    }
}

/// One field of a message. The web view hands over a number and a boolean as the same class, so
/// each is asked what it really is.
enum Field {
    /// A whole number, or nil.
    static func whole(_ value: Any?) -> Int? {
        guard let number = value as? NSNumber, CFGetTypeID(number) != CFBooleanGetTypeID() else { return nil }
        let double = number.doubleValue
        guard double.isFinite, double == double.rounded(), abs(double) <= 9_007_199_254_740_991 else { return nil }
        return Int(double)
    }

    /// A boolean, or nil.
    static func flag(_ value: Any?) -> Bool? {
        guard let number = value as? NSNumber, CFGetTypeID(number) == CFBooleanGetTypeID() else { return nil }
        return number.boolValue
    }
}
