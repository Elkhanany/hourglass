import XCTest
@testable import Hourglass

/// How a message from the page is read (docs/design/bridge.md 4): one good one of each type with
/// each of its fields, and no message at all for a field that is wrong. No web view is needed: a
/// body is a dictionary of the kinds a web view hands over.
final class PageMessageTests: XCTestCase {
    /// The bridge's own two examples (4.1).
    private let plain: [String: Any] = [
        "type": "session", "v": 1, "at": 1_798_024_412_331, "state": "running", "held": false,
        "durationMs": 300_000, "rounds": 1, "remainingMs": 299_999, "endsAt": 1_798_024_712_330, "phases": [Any]()
    ]
    private let sequence: [String: Any] = [
        "type": "session", "v": 1, "at": 1_798_026_379_625, "state": "running", "held": false,
        "durationMs": 1_500_000, "rounds": 2, "remainingMs": 3_603_800, "endsAt": 1_798_029_983_425,
        "phases": [
            ["kind": "work", "round": 1, "endsAt": 1_798_027_879_625] as [String: Any],
            ["kind": "rest", "round": 1, "endsAt": 1_798_028_179_625] as [String: Any],
            ["kind": "work", "round": 2, "endsAt": 1_798_029_683_425] as [String: Any],
            ["kind": "rest", "round": 2, "endsAt": 1_798_029_983_425] as [String: Any]
        ] as [Any]
    ]
    private let endBuzz: [String: Any] = [
        "type": "buzz", "v": 1, "pattern": [16, 110, 16, 110, 42] as [Any], "endAt": 1_798_024_712_330
    ]
    private let look: [String: Any] = ["type": "look", "v": 1, "look": "light", "background": "#f3f0ea"]
    private let settings: [String: Any] = ["type": "settings", "v": 1, "json": "{\"theme\":\"sahara\",\"volume\":0.8}"]

    // MARK: session

    func testAPlainGlassIsRead() throws {
        let read = try session(plain)
        XCTAssertEqual(read.at, 1_798_024_412_331)
        XCTAssertEqual(read.state, .running)
        XCTAssertEqual(read.held, false)
        XCTAssertEqual(read.durationMs, 300_000)
        XCTAssertEqual(read.rounds, 1)
        XCTAssertEqual(read.remainingMs, 299_999)
        XCTAssertEqual(read.endsAt, 1_798_024_712_330)
        XCTAssertEqual(read.phases, [])
    }

    func testASequenceIsReadWithItsPhases() throws {
        let read = try session(sequence)
        XCTAssertEqual(read.rounds, 2)
        XCTAssertEqual(read.endsAt, 1_798_029_983_425)
        XCTAssertEqual(read.phases, [
            GlassSession.Phase(kind: .work, round: 1, endsAt: 1_798_027_879_625),
            GlassSession.Phase(kind: .rest, round: 1, endsAt: 1_798_028_179_625),
            GlassSession.Phase(kind: .work, round: 2, endsAt: 1_798_029_683_425),
            GlassSession.Phase(kind: .rest, round: 2, endsAt: 1_798_029_983_425)
        ])
        let long: [String: Any] = ["kind": "long", "round": 1, "endsAt": 1_798_028_179_625]
        XCTAssertEqual(try session(changed(sequence, "phases", to: [long])).phases.first?.kind, .long)
    }

    /// The web view hands over every number as a floating-point one.
    func testAWholeNumberMayComeAsAFloatingPointOne() throws {
        let read = try session(changed(plain, "endsAt", to: 1_798_024_712_330.0))
        XCTAssertEqual(read, try session(plain))
    }

    /// A glass with no known end: the page sends null, which comes as a null object, never as a missing key.
    func testWithoutAnEndTheEndIsNull() throws {
        for state in ["idle", "paused", "done"] {
            let body = changed(changed(plain, "state", to: state), "endsAt", to: NSNull())
            XCTAssertEqual(try session(body).state.rawValue, state)
            XCTAssertNil(try session(body).endsAt, state)
            assertRefused(changed(body, "endsAt", to: nil), state + " without the key")
            assertRefused(changed(body, "endsAt", to: 1_798_024_712_330), state + " with an end")
        }
        let held = changed(changed(plain, "held", to: true), "endsAt", to: NSNull())
        XCTAssertEqual(try session(held).held, true)
        XCTAssertNil(try session(held).endsAt)

        assertRefused(changed(plain, "endsAt", to: NSNull()), "running, and no end")
        assertRefused(changed(plain, "endsAt", to: nil), "running, and no key for the end")
        assertRefused(changed(plain, "held", to: true), "held, with an end")
    }

    func testASessionWithAWrongFieldIsNone() {
        let wrong: [(String, Any?)] = [
            ("at", nil), ("at", 0), ("at", "1798024412331"), ("at", true), ("at", 1.5),
            ("state", nil), ("state", "stopped"), ("state", "Running"), ("state", 1),
            ("held", nil), ("held", 0), ("held", "false"), ("held", NSNull()),
            ("durationMs", nil), ("durationMs", 0), ("durationMs", true),
            ("rounds", nil), ("rounds", 0), ("rounds", true),
            ("remainingMs", nil), ("remainingMs", -1), ("remainingMs", false), ("remainingMs", Double.nan),
            ("endsAt", 0), ("endsAt", true), ("endsAt", "soon"), ("endsAt", 1e300),
            ("phases", nil), ("phases", NSNull()), ("phases", "none"), ("phases", [1] as [Any])
        ]
        for (field, value) in wrong { assertRefused(changed(plain, field, to: value), "\(field): \(String(describing: value))") }
    }

    func testAPhaseWithAWrongFieldMakesTheSessionNone() throws {
        let phase: [String: Any] = ["kind": "work", "round": 1, "endsAt": 1_798_027_879_625]
        XCTAssertEqual(try session(changed(plain, "phases", to: [phase])).phases.count, 1)
        let wrong: [(String, Any?)] = [
            ("kind", nil), ("kind", "break"), ("kind", 1),
            ("round", nil), ("round", 0), ("round", true),
            ("endsAt", nil), ("endsAt", NSNull()), ("endsAt", 0), ("endsAt", true)
        ]
        for (field, value) in wrong {
            assertRefused(changed(plain, "phases", to: [changed(phase, field, to: value)]), "\(field): \(String(describing: value))")
        }
        XCTAssertEqual(try session(changed(plain, "phases", to: Array(repeating: phase, count: 24))).phases.count, 24)
        assertRefused(changed(plain, "phases", to: Array(repeating: phase, count: 25)), "25 phases")
    }

    // MARK: buzz

    func testABuzzIsRead() {
        XCTAssertEqual(PageMessage.read(endBuzz), .buzz(pattern: [16, 110, 16, 110, 42], endAt: 1_798_024_712_330))
        let tap: [String: Any] = ["type": "buzz", "v": 1, "pattern": [8] as [Any]]
        XCTAssertEqual(PageMessage.read(tap), .buzz(pattern: [8], endAt: nil))
        XCTAssertEqual(PageMessage.read(changed(tap, "pattern", to: [8, 40, 18] as [Any])), .buzz(pattern: [8, 40, 18], endAt: nil))
    }

    func testABuzzWithAWrongFieldIsNone() {
        let wrong: [(String, Any?)] = [
            ("pattern", nil), ("pattern", 8), ("pattern", [Any]()), ("pattern", [8, 40] as [Any]),
            ("pattern", ["8"] as [Any]), ("pattern", [true] as [Any]), ("pattern", [-8] as [Any]), ("pattern", [8.5] as [Any]),
            ("endAt", 0), ("endAt", true), ("endAt", NSNull()), ("endAt", "now")
        ]
        for (field, value) in wrong { assertRefused(changed(endBuzz, field, to: value), "\(field): \(String(describing: value))") }
    }

    // MARK: look

    func testALookIsRead() {
        XCTAssertEqual(PageMessage.read(look), .look(Look(name: .light, background: "#f3f0ea")))
        let dark = changed(changed(look, "look", to: "dark"), "background", to: "#0b0c0e")
        XCTAssertEqual(PageMessage.read(dark), .look(Look(name: .dark, background: "#0b0c0e")))
    }

    func testALookWithAWrongFieldIsNone() {
        let wrong: [(String, Any?)] = [
            ("look", nil), ("look", "bright"), ("look", 1),
            ("background", nil), ("background", "white"), ("background", "#fff"), ("background", "#f3f0ea "),
            ("background", "#f3f0ea\n"), ("background", 0)
        ]
        for (field, value) in wrong { assertRefused(changed(look, field, to: value), "\(field): \(String(describing: value))") }
    }

    // MARK: settings

    func testTheSettingsAreReadCharacterForCharacter() {
        XCTAssertEqual(PageMessage.read(settings), .settings(json: "{\"theme\":\"sahara\",\"volume\":0.8}"))
        let spaced = "{ \"b\" : 1,\n  \"a\" : \"\u{e9}\u{2028}\" }"
        XCTAssertEqual(PageMessage.read(changed(settings, "json", to: spaced)), .settings(json: spaced))
    }

    func testSettingsThatAreNotOneObjectAreNone() {
        let long = "{\"a\":\"" + String(repeating: "x", count: SettingsMirror.longest) + "\"}"
        let wrong: [Any?] = [nil, NSNull(), 1, "", "words", "[1]", "null", "{\"a\":1", long, ["theme": "sahara"]]
        for value in wrong { assertRefused(changed(settings, "json", to: value), String(String(describing: value).prefix(80))) }
    }

    // MARK: Any message

    func testAMessageOfNoKnownTypeOrVersionIsNone() {
        for good in [plain, sequence, endBuzz, look, settings] {
            let type = String(describing: good["type"])
            XCTAssertNotNil(PageMessage.read(good), type)
            XCTAssertNotNil(PageMessage.read(changed(good, "more", to: "words")), type + " with a field that is not known")
            for value in [nil, "", "sessions", "Session", 1, NSNull()] as [Any?] {
                assertRefused(changed(good, "type", to: value), type + " as \(String(describing: value))")
            }
            for value in [nil, 0, 2, 1.5, true, "1", NSNull()] as [Any?] {
                assertRefused(changed(good, "v", to: value), type + " of version \(String(describing: value))")
            }
        }
        for body in ["session", 1, NSNull(), [plain]] as [Any] {
            XCTAssertNil(PageMessage.read(body), "\(body)")
        }
    }

    /// A number and a boolean are of one class as they come from the web view, and are not one another.
    func testABooleanIsNoNumber() {
        XCTAssertEqual(Field.whole(NSNumber(value: 1)), 1)
        XCTAssertEqual(Field.whole(NSNumber(value: 1.0)), 1)
        XCTAssertNil(Field.whole(NSNumber(value: true)))
        XCTAssertNil(Field.whole(NSNumber(value: false)))
        XCTAssertEqual(Field.flag(NSNumber(value: true)), true)
        XCTAssertEqual(Field.flag(NSNumber(value: false)), false)
        XCTAssertNil(Field.flag(NSNumber(value: 1)))
        XCTAssertNil(Field.flag(NSNumber(value: 0.0)))
    }

    // MARK: Helpers

    private func session(_ body: [String: Any]) throws -> GlassSession {
        guard case .session(let session)? = PageMessage.read(body) else {
            return try XCTUnwrap(nil as GlassSession?, "not read: \(body)")
        }
        return session
    }

    /// The message with one field of another value, or, for nil, without it.
    private func changed(_ body: [String: Any], _ field: String, to value: Any?) -> [String: Any] {
        var other = body
        if let value = value { other[field] = value } else { other.removeValue(forKey: field) }
        return other
    }

    private func assertRefused(_ body: [String: Any], _ what: String, line: UInt = #line) {
        XCTAssertNil(PageMessage.read(body), what, line: line)
    }
}
