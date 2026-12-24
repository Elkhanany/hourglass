import XCTest
@testable import Hourglass

/// How the haptics are played (#97): when, and when not. A list stands in for the phone, since the
/// simulator has nothing to feel.
final class HapticsTests: XCTestCase {
    @MainActor
    private final class List: HapticPlayer {
        var isActive = true
        var played: [HapticPattern.Kind] = []
        var times: [ContinuousClock.Instant] = []
        var prepared: [HapticPattern.Kind] = []

        func prepare(_ kind: HapticPattern.Kind) {
            prepared.append(kind)
        }

        func play(_ kind: HapticPattern.Kind) {
            played.append(kind)
            times.append(ContinuousClock.now)
        }
    }

    private let end = [16, 110, 16, 110, 42]
    private let endAt = 1_798_024_712_330

    @MainActor
    func testOneTapIsPlayedAtOnce() {
        let list = List()
        let haptics = Haptics(player: list)
        haptics.play(pattern: [8], endAt: nil)
        XCTAssertEqual(list.played, [.light])
        XCTAssertNil(haptics.rest)
        haptics.play(pattern: end, endAt: endAt)
        XCTAssertEqual(list.played, [.light, .success])
        XCTAssertNil(haptics.rest)
    }

    @MainActor
    func testTheGapOfACrackIsKept() async {
        let list = List()
        let haptics = Haptics(player: list)
        haptics.play(pattern: [8, 40, 18], endAt: nil)
        XCTAssertEqual(list.played, [.light])
        XCTAssertEqual(list.prepared, [.medium])
        await haptics.rest?.value
        XCTAssertEqual(list.played, [.light, .medium])
        guard list.times.count == 2 else { return }
        // (8 + 40, less 1 for a timer's rounding. How late the second may come depends on the machine.)
        XCTAssertGreaterThanOrEqual(list.times[0].duration(to: list.times[1]), .milliseconds(47))
    }

    @MainActor
    func testANewPatternDropsWhatIsLeftOfTheOld() async {
        let list = List()
        let haptics = Haptics(player: list)
        haptics.play(pattern: [8, 40, 18], endAt: nil)
        let old = haptics.rest
        XCTAssertNotNil(old)
        haptics.play(pattern: [30], endAt: nil)
        await old?.value
        XCTAssertEqual(list.played, [.light, .heavy])
    }

    @MainActor
    func testNothingIsPlayedWhileTheAppIsNotActive() async {
        let list = List()
        let haptics = Haptics(player: list)
        list.isActive = false
        haptics.play(pattern: [8, 40, 18], endAt: nil)
        XCTAssertNil(haptics.rest)
        haptics.play(pattern: end, endAt: endAt)
        XCTAssertEqual(list.played, [])

        list.isActive = true
        haptics.play(pattern: [8, 40, 18], endAt: nil)
        list.isActive = false
        await haptics.rest?.value
        XCTAssertEqual(list.played, [.light], "the app went away between the two taps")
    }

    /// The page may have asked for an end's haptic before it was told that the shell has signalled that end.
    @MainActor
    func testAnEndTheShellSignalledIsLeftOutAndNoOther() {
        let list = List()
        let haptics = Haptics(player: list)
        haptics.endSignalled(at: endAt)
        haptics.play(pattern: end, endAt: endAt + 3)
        XCTAssertEqual(list.played, [])
        haptics.play(pattern: [8], endAt: nil)
        haptics.play(pattern: end, endAt: endAt + 60_000)
        XCTAssertEqual(list.played, [.light, .success])
    }

    /// The generators themselves take every kind. Nothing is felt in the simulator.
    @MainActor
    func testThePhonesOwnPlayerTakesEveryKind() {
        let phone = PhoneHaptics()
        for kind in HapticPattern.Kind.allCases {
            phone.prepare(kind)
            phone.play(kind)
        }
    }
}
