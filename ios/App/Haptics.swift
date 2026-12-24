import UIKit

/// The haptics the page asks for (bridge design 4.2), played at once. HapticPattern says what a
/// pattern becomes. The page has looked at its own Haptics setting before it asks.
///
/// Nothing is played while the app is not active. A new pattern takes the place of one that is still
/// playing: the taps the old one has left are dropped, since a tap that comes late is worse than none.
@MainActor
final class Haptics {
    private let player: any HapticPlayer
    private var signalledEnd: Int?

    /// The taps of the latest pattern that come after its first moment; nil when it has none.
    private(set) var rest: Task<Void, Never>?

    /// `player` is the phone's own unless a test gives another.
    init(player: (any HapticPlayer)? = nil) {
        self.player = player ?? PhoneHaptics()
    }

    /// `pattern` is ms on, off, on, ...; `endAt` is there only for the end of a glass: that end's time.
    func play(pattern: [Int], endAt: Int?) {
        if let endAt = endAt, let signalled = signalledEnd, HapticPattern.isSameEnd(endAt, signalled) { return }
        rest?.cancel()
        rest = nil
        guard player.isActive else { return }
        var later: [HapticPattern.Beat] = []
        for beat in HapticPattern.beats(pattern, isEnd: endAt != nil) {
            if beat.at == 0 { player.play(beat.kind) } else { later.append(beat) }
        }
        if !later.isEmpty { playLater(later) }
    }

    /// The shell has signalled this end of a glass itself. The page may have found it already and asked
    /// for its haptic, in a message that is still on its way here: that one is left out (bridge design 5.5).
    func endSignalled(at: Int) {
        signalledEnd = at
    }

    /// Each tap at its own time from the pattern's start, so that one that is late does not delay the next.
    private func playLater(_ beats: [HapticPattern.Beat]) {
        let player = self.player
        let start = ContinuousClock.now
        for beat in beats { player.prepare(beat.kind) }
        rest = Task { @MainActor in
            for beat in beats {
                let due = start.advanced(by: .milliseconds(beat.at))
                try? await Task.sleep(until: due, tolerance: .zero, clock: .continuous)
                guard !Task.isCancelled, player.isActive else { return }
                player.play(beat.kind)
            }
        }
    }
}

/// What plays the taps: the phone, or in a test a list.
@MainActor
protocol HapticPlayer: AnyObject {
    /// Whether the app is active: in front, with nothing of the system's over it.
    var isActive: Bool { get }
    /// A tap of this kind comes in a moment.
    func prepare(_ kind: HapticPattern.Kind)
    func play(_ kind: HapticPattern.Kind)
}

/// The phone's own haptics. The generators are kept for as long as the app runs, not made for each
/// tap. A phone without them, one whose System Haptics are off, and the simulator play nothing.
@MainActor
final class PhoneHaptics: HapticPlayer {
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)
    private let notification = UINotificationFeedbackGenerator()

    var isActive: Bool {
        return UIApplication.shared.applicationState == .active
    }

    func prepare(_ kind: HapticPattern.Kind) {
        switch kind {
        case .light: light.prepare()
        case .medium: medium.prepare()
        case .heavy: heavy.prepare()
        case .success: notification.prepare()
        }
    }

    func play(_ kind: HapticPattern.Kind) {
        switch kind {
        case .light: light.impactOccurred()
        case .medium: medium.impactOccurred()
        case .heavy: heavy.impactOccurred()
        case .success: notification.notificationOccurred(.success)
        }
    }
}
