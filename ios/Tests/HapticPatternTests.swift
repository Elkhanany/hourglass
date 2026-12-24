import XCTest
@testable import Hourglass

/// What a pattern of the page's becomes (docs/design/bridge.md 4.2, #97): every one the page sends,
/// and odd ones. Plain values: nothing is played here.
final class HapticPatternTests: XCTestCase {
    /// Every single length app.js sends.
    func testEverySingleLengthIsOneTapAtOnce() {
        let table: [(HapticPattern.Kind, [Int])] = [
            (.light, [4, 6, 8, 10, 12]),
            (.medium, [14, 16, 18, 20, 22]),
            (.heavy, [30])
        ]
        for (kind, lengths) in table {
            for length in lengths { XCTAssertEqual(beats([length]), [beat(0, kind)], "\(length) ms") }
        }
    }

    func testBetweenAndBeyondThePagesLengths() {
        XCTAssertEqual(beats([1]), [beat(0, .light)])
        XCTAssertEqual(beats([13]), [beat(0, .medium)])
        XCTAssertEqual(beats([23]), [beat(0, .heavy)])
        XCTAssertEqual(beats([60_000]), [beat(0, .heavy)])
    }

    func testACrackAndAMendAreTwoTapsWithTheirGap() {
        XCTAssertEqual(beats([8, 40, 18]), [beat(0, .light), beat(48, .medium)])
        XCTAssertEqual(beats([10, 60, 10]), [beat(0, .light), beat(70, .light)])
    }

    func testTheEndOfAGlassIsTheSystemsSuccess() {
        let end = [16, 110, 16, 110, 42]
        XCTAssertEqual(HapticPattern.beats(end, isEnd: true), [beat(0, .success)])
        XCTAssertEqual(beats(end), [beat(0, .success)], "the pattern alone")
        XCTAssertEqual(HapticPattern.beats([8], isEnd: true), [beat(0, .success)], "the end's time alone")
        XCTAssertEqual(beats([16, 110, 16, 110, 41]), [beat(0, .medium), beat(126, .medium), beat(252, .heavy)])
    }

    func testWithNothingOnNothingIsPlayed() {
        for pattern in [[], [0], [0, 0, 0], [0, 40], [-8]] as [[Int]] { XCTAssertEqual(beats(pattern), [], "\(pattern)") }
    }

    func testAnEvenCountEndsInAPauseThatIsNothing() {
        XCTAssertEqual(beats([8, 40]), [beat(0, .light)])
        XCTAssertEqual(beats([8, 40, 18, 500]), [beat(0, .light), beat(48, .medium)])
    }

    func testZerosAreNoTapAndNoPause() {
        XCTAssertEqual(beats([0, 40, 8]), [beat(40, .light)])
        XCTAssertEqual(beats([8, 40, 0, 40, 18]), [beat(0, .light), beat(88, .medium)])
        XCTAssertEqual(beats([8, 0, 8]), [beat(0, .medium)], "16 ms without a pause")
        XCTAssertEqual(beats([8, 0, 0, 0, 30]), [beat(0, .heavy)])
    }

    func testNoMoreThanThreeTapsAndNoneAfterASecond() {
        XCTAssertEqual(beats([8, 40, 8, 40, 8, 40, 30, 40, 30]), [beat(0, .light), beat(48, .light), beat(96, .light)])
        XCTAssertEqual(beats([8, 992, 8]), [beat(0, .light), beat(1000, .light)])
        XCTAssertEqual(beats([8, 993, 8]), [beat(0, .light)])
        XCTAssertEqual(beats([2000, 40, 8]), [beat(0, .heavy)])
        XCTAssertEqual(beats(Array(repeating: Int.max, count: 9)), [beat(0, .heavy)])
        XCTAssertEqual(beats(Array(repeating: 1, count: 10_000)).count, 3)
    }

    func testTwoTimesAreTheSameEndWithinTwoSeconds() {
        let end = 1_798_024_712_330
        for apart in [0, 1, 2000, -2000] { XCTAssertTrue(HapticPattern.isSameEnd(end + apart, end), "\(apart)") }
        for apart in [2001, -2001, 10_000] { XCTAssertFalse(HapticPattern.isSameEnd(end + apart, end), "\(apart)") }
    }

    private func beats(_ pattern: [Int]) -> [HapticPattern.Beat] {
        return HapticPattern.beats(pattern, isEnd: false)
    }

    private func beat(_ at: Int, _ kind: HapticPattern.Kind) -> HapticPattern.Beat {
        return HapticPattern.Beat(at: at, kind: kind)
    }
}
