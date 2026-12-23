import UIKit

/// The look the page is in (bridge design 4.3): what the shell draws around the page follows it.
struct Look: Equatable {
    enum Name: String {
        case dark
        case light
    }

    let name: Name
    /// The page's colour, as "#rrggbb".
    let background: String

    /// Until the page has told its look: the launch screen's colour (LaunchBackground in the asset catalogue).
    static let atLaunch = Look(name: .dark, background: "#0b0c0e")

    var statusBarStyle: UIStatusBarStyle {
        return name == .dark ? .lightContent : .darkContent
    }

    var backgroundColor: UIColor {
        return Look.color(background)
    }

    /// The ink of the shell's own words, as the page has it for its note.
    var inkColor: UIColor {
        return Look.color(name == .dark ? "#d8d2c8" : "#2a2723")
    }

    private static func color(_ hex: String) -> UIColor {
        let value = UInt32(hex.dropFirst(), radix: 16) ?? 0
        return UIColor(
            red: CGFloat((value >> 16) & 0xff) / 255,
            green: CGFloat((value >> 8) & 0xff) / 255,
            blue: CGFloat(value & 0xff) / 255,
            alpha: 1
        )
    }
}
