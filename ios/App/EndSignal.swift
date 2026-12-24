import Foundation

/// The end of a glass while the phone is locked: local notifications, in #95. Today it keeps the
/// page's latest session, in memory, and does nothing with it.
final class EndSignal {
    private(set) var latest: GlassSession?

    func keep(_ session: GlassSession) {
        latest = session
    }

    /// The app is away and the page has said its last word. #95 schedules the notifications here, from `latest`.
    func wentAway() {
    }

    /// The app is back. #95 takes the notifications back here, and gives the end that was signalled meanwhile.
    func cameBack() -> Int? {
        return nil
    }
}
