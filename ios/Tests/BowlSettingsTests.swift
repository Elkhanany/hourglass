import XCTest
@testable import Hourglass

/// Whether the bowl is heard, by the settings the page last told (#95): the page's own answer, and its
/// defaults for what is missing or wrong. Plain functions: nothing here asks the system.
final class BowlSettingsTests: XCTestCase {
    /// Texts, and whether the page rings its bowl by them. tools/test/check-ios.test.js asks the page's own
    /// code the same, row by row: keep the form of a row.
    private static let table: [(json: String, isHeard: Bool)] = [
        (#"{}"#, true),
        (#"{"theme":"sahara","volume":0.8,"muted":false,"chime":true,"bowlLevel":1,"bowlRings":"once"}"#, true),
        // each of the four by itself
        (#"{"chime":false}"#, false),
        (#"{"muted":true}"#, false),
        (#"{"volume":0}"#, false),
        (#"{"bowlLevel":0}"#, false),
        // the least there is, and the most
        (#"{"volume":0.01,"bowlLevel":0.02}"#, true),
        (#"{"volume":1,"bowlLevel":2}"#, true),
        // one that is off is not made up for by the others
        (#"{"chime":true,"muted":false,"volume":1,"bowlLevel":0}"#, false),
        (#"{"chime":true,"muted":true,"volume":1,"bowlLevel":2}"#, false),
        // a value of another type is no value: the default
        (#"{"chime":0}"#, true),
        (#"{"chime":"false"}"#, true),
        (#"{"chime":null}"#, true),
        (#"{"muted":1}"#, true),
        (#"{"muted":"true"}"#, true),
        (#"{"volume":false}"#, true),
        (#"{"volume":"0"}"#, true),
        (#"{"volume":null}"#, true),
        (#"{"bowlLevel":false}"#, true),
        (#"{"bowlLevel":[0]}"#, true),
        // one damaged value costs its own setting the default, and no other
        (#"{"chime":0,"muted":true}"#, false),
        (#"{"muted":1,"volume":0}"#, false),
        // a level out of range: the bowl's is the default, the sound's is taken as it is
        (#"{"bowlLevel":-1}"#, true),
        (#"{"bowlLevel":2.5}"#, true),
        (#"{"volume":-1}"#, false),
        (#"{"volume":7}"#, true)
    ]

    func testTheBowlIsHeardWhereThePageRingsIt() {
        for row in BowlSettingsTests.table {
            XCTAssertEqual(BowlSettings.isHeard(in: row.json), row.isHeard, row.json)
        }
    }

    /// Nothing kept, or nothing that can be read: the page starts with its defaults, and rings.
    func testWithoutSettingsItIsAsTheAppComes() {
        XCTAssertTrue(BowlSettings.isHeard(in: nil))
        for text in ["", "{", "[]", "null", "\"muted\""] {
            XCTAssertTrue(BowlSettings.isHeard(in: text), text)
        }
    }
}
