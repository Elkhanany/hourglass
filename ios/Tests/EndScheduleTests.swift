import XCTest
@testable import Hourglass

/// Which notifications a session gives (docs/design/bridge.md 5.6): when, of what kind, with which
/// words and which sound. Plain functions: nothing here asks the system.
final class EndScheduleTests: XCTestCase {
    private let now = 1_798_026_379_625

    private func session(_ state: String = "running", held: Bool = false, endsIn: Int? = nil, rounds: Int = 1,
                         phases: [(String, Int, Int)] = []) throws -> GlassSession {
        let list: [Any] = phases.map { ["kind": $0.0, "round": $0.1, "endsAt": now + $0.2] as [String: Any] }
        let message: [String: Any] = [
            "at": now, "state": state, "held": held, "durationMs": 1_500_000, "rounds": rounds, "remainingMs": endsIn ?? 0,
            "endsAt": endsIn.map { (now + $0) as Any } ?? NSNull(), "phases": list
        ]
        return try XCTUnwrap(GlassSession(message: message))
    }

    /// The bridge's own example (4.1), two rounds of 25 and 5 minutes.
    private func sequence(long: Bool = false) throws -> GlassSession {
        return try session(endsIn: 3_603_800, rounds: 2, phases: [
            ("work", 1, 1_500_000), ("rest", 1, 1_800_000), ("work", 2, 3_303_800), (long ? "long" : "rest", 2, 3_603_800)
        ])
    }

    func testAPlainGlassGivesOneForItsEnd() throws {
        let notices = EndSchedule.notices(for: try session(endsIn: 300_000), now: now, bowlIsHeard: true)
        XCTAssertEqual(notices, [
            EndNotice(kind: .end, at: now + 300_000, title: "Time is up", body: "The glass has run out.", sound: "bowl.wav")
        ])
    }

    func testAGlassThatDoesNotRunGivesNone() throws {
        for state in ["idle", "paused", "done"] {
            XCTAssertEqual(EndSchedule.notices(for: try session(state), now: now, bowlIsHeard: true), [], state)
        }
        XCTAssertEqual(EndSchedule.notices(for: nil, now: now, bowlIsHeard: true), [], "no session was told")
    }

    func testAHeldGlassGivesNone() throws {
        XCTAssertEqual(EndSchedule.notices(for: try session(held: true), now: now, bowlIsHeard: true), [])
    }

    func testAnEndPastOrTooNearGivesNone() throws {
        let read = try session(endsIn: 60_000)
        XCTAssertEqual(EndSchedule.notices(for: read, now: now + 60_001, bowlIsHeard: true), [], "past")
        XCTAssertEqual(EndSchedule.notices(for: read, now: now + 60_000, bowlIsHeard: true), [], "now")
        XCTAssertEqual(EndSchedule.notices(for: read, now: now + 59_001, bowlIsHeard: true), [], "too near")
        XCTAssertEqual(EndSchedule.notices(for: read, now: now + 59_000, bowlIsHeard: true).count, 1, "one second away")
    }

    /// One for each earlier phase end and one for the end, which is the last phase's own.
    func testASequenceGivesOneForEachPhaseEnd() throws {
        let soft = "bowl-soft.wav"
        XCTAssertEqual(EndSchedule.notices(for: try sequence(), now: now, bowlIsHeard: true), [
            EndNotice(kind: .phase(.work), at: now + 1_500_000, title: "Work is over", body: "Rest · 1 of 2", sound: soft),
            EndNotice(kind: .phase(.rest), at: now + 1_800_000, title: "Rest is over", body: "Work · 2 of 2", sound: soft),
            EndNotice(kind: .phase(.work), at: now + 3_303_800, title: "Work is over", body: "Rest · 2 of 2", sound: soft),
            EndNotice(kind: .end, at: now + 3_603_800, title: "Time is up", body: "The glass has run out.", sound: "bowl.wav")
        ])
    }

    /// Where the page would ring no bowl every one is there as it was, but for its sound.
    func testWhereTheBowlIsNotHeardTheyAreTheSameWithoutASound() throws {
        let heard = EndSchedule.notices(for: try sequence(), now: now, bowlIsHeard: true)
        let silent = EndSchedule.notices(for: try sequence(), now: now, bowlIsHeard: false)
        XCTAssertEqual(silent.count, 4)
        XCTAssertEqual(silent.map { $0.sound }, [nil, nil, nil, nil])
        XCTAssertEqual(silent, heard.map { EndNotice(kind: $0.kind, at: $0.at, title: $0.title, body: $0.body, sound: nil) })
    }

    func testALongBreakIsNamedAsItBegins() throws {
        let notices = EndSchedule.notices(for: try sequence(long: true), now: now, bowlIsHeard: true)
        XCTAssertEqual(notices.map { $0.body }, ["Rest · 1 of 2", "Work · 2 of 2", "Long break", "The glass has run out."])
        XCTAssertEqual(notices.last?.kind, .end)
    }

    func testOneRoundIsNotCounted() throws {
        let read = try session(endsIn: 4_140_000, phases: [("work", 1, 3_120_000), ("rest", 1, 4_140_000)])
        XCTAssertEqual(EndSchedule.notices(for: read, now: now, bowlIsHeard: true).map { $0.body }, ["Rest", "The glass has run out."])
    }

    /// A phase end that passed since the session was told is left out, and so is one too near.
    func testAPhaseEndPastOrTooNearIsLeftOut() throws {
        XCTAssertEqual(EndSchedule.notices(for: try sequence(), now: now + 1_500_001, bowlIsHeard: true).count, 3)
        XCTAssertEqual(EndSchedule.notices(for: try sequence(), now: now + 1_799_500, bowlIsHeard: true).map { $0.at },
                       [now + 3_303_800, now + 3_603_800])
    }

    func testTheyComeInTimeOrderAtMost24AndTheEndIsKept() throws {
        // 24 phases are the most the page tells: 23 phase ends and the end.
        let whole = (1...24).map { ($0 % 2 == 1 ? "work" : "rest", ($0 + 1) / 2, $0 * 60_000) }
        let all = EndSchedule.notices(for: try session(endsIn: 24 * 60_000, rounds: 12, phases: whole), now: now, bowlIsHeard: true)
        XCTAssertEqual(all.map { $0.at }, (1...24).map { now + $0 * 60_000 })
        XCTAssertEqual(all.filter { $0.kind == .end }.count, 1)

        // One more end than there is room for: the last phase end gives way, not the end, nor the soonest.
        let more = EndSchedule.notices(for: try session(endsIn: 25 * 60_000, rounds: 12, phases: whole.reversed()), now: now, bowlIsHeard: true)
        XCTAssertEqual(more.map { $0.at }, (1...23).map { now + $0 * 60_000 } + [now + 25 * 60_000])
        XCTAssertEqual(more.last?.kind, .end)
    }
}
