import Foundation

/// The native mode object, window.HourglassNative (bridge design 3): it tells the page that it runs
/// in the app, before any script of the page.
struct NativeMode {
    /// The version of the contract this shell was built for (bridge design 2).
    static let contract = 1
    static let platform = "ios"

    var version: String
    var build: String
    var osBuild: String?
    var settings: String?

    /// The app's own: its version and build from Info.plist, the system's build, the settings kept.
    static func current(settings: String?) -> NativeMode {
        let info = Bundle.main
        return NativeMode(
            version: info.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "",
            build: info.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "",
            osBuild: systemBuild(),
            settings: settings
        )
    }

    /// The script that sets the object, or nil when the version or the build has not the form the
    /// contract asks for. The page refuses the whole object for one wrong field, so an osBuild or
    /// settings of the wrong form are left out.
    var script: String? {
        guard NativeMode.matches(version, "[0-9]{1,4}(\\.[0-9]{1,4}){0,2}"),
              NativeMode.matches(build, "[0-9]{1,9}(\\.[0-9]{1,9}){0,2}") else { return nil }
        var object: [String: Any] = [
            "contract": NativeMode.contract,
            "platform": NativeMode.platform,
            "version": version,
            "build": build
        ]
        if let osBuild = osBuild, NativeMode.matches(osBuild, "[0-9A-Za-z]{1,16}") { object["osBuild"] = osBuild }
        if let settings = settings, SettingsMirror.isSound(settings) { object["settings"] = settings }
        guard let data = try? JSONSerialization.data(withJSONObject: object, options: [.sortedKeys]) else { return nil }
        return "window.HourglassNative = Object.freeze(" + String(decoding: data, as: UTF8.self) + ");"
    }

    /// Whether the whole text has the form.
    static func matches(_ text: String, _ form: String) -> Bool {
        return text.range(of: "\\A(?:" + form + ")\\z", options: .regularExpression) != nil
    }

    /// The operating system's build, such as "23B85".
    private static func systemBuild() -> String? {
        var size = 0
        guard sysctlbyname("kern.osversion", nil, &size, nil, 0) == 0, size > 0 else { return nil }
        var bytes = [UInt8](repeating: 0, count: size)
        guard sysctlbyname("kern.osversion", &bytes, &size, nil, 0) == 0 else { return nil }
        return String(decoding: bytes.prefix { $0 != 0 }, as: UTF8.self)
    }
}
