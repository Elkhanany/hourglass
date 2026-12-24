import UserNotifications
import XCTest
@testable import Hourglass

/// The end's notifications as the system takes them. Nobody is asked for permission here: an alert
/// would stay over the app, and no unit test can answer it. In the job the smoke test runs after these,
/// and holds that the first Start brings the question up: a test here that asked would take it away.
final class EndNotificationsTests: XCTestCase {
    @MainActor
    func testARequestHasItsTimeItsWordsAndASound() throws {
        let date = Date()
        let start = Int(date.timeIntervalSince1970 * 1000)
        let requests = EndNotifications.requests(for: notices(from: start), at: date)
        XCTAssertEqual(requests.map { $0.identifier }, ["hourglass.glass.phase.1", "hourglass.glass.end"])
        let last = try XCTUnwrap(requests.last)
        XCTAssertEqual(last.content.title, "Time is up")
        XCTAssertEqual(last.content.body, "The glass has run out.")
        XCTAssertNotNil(last.content.sound)
        let trigger = try XCTUnwrap(last.trigger as? UNTimeIntervalNotificationTrigger)
        XCTAssertEqual(trigger.timeInterval, 7200, accuracy: 0.01)
        XCTAssertFalse(trigger.repeats)

        // A time that has passed meanwhile must not end the app.
        let late = EndNotifications.requests(for: notices(from: start), at: date.addingTimeInterval(9000))
        XCTAssertEqual(late.count, 2)
    }

    /// A request carries the bowl's own sound, not the system's, and the system's only where the file is
    /// missing. Apple does not say how two sounds compare, so each way of comparing is tried first on
    /// sounds of which it is known whether they are the same, and is used only if it tells them right. The
    /// log says what each way gave. If none does, nothing is held here, and the log says that: check-ios
    /// in tools/test then holds the line that makes the sound.
    @MainActor
    func testTheRequestsCarryTheBowlsOwnSounds() throws {
        let start = Int(Date().timeIntervalSince1970 * 1000)
        let files = [EndSchedule.phaseSound, "no-such-sound.wav", EndSchedule.endSound]
        let notices = files.enumerated().map { index, file in
            EndNotice(kind: index == 2 ? .end : .phase(.work), at: start + 3_600_000 * (index + 1), title: "", body: "", sound: file)
        }
        let sounds = try EndNotifications.requests(for: notices, at: Date()).map { try XCTUnwrap($0.content.sound) }
        XCTAssertEqual(sounds.count, 3)
        guard sounds.count == 3 else { return }

        func named(_ file: String) -> UNNotificationSound { return UNNotificationSound(named: UNNotificationSoundName(rawValue: file)) }
        /// The texts in a sound's archive: its file's name would be one. (Not its bytes: their order may change.)
        func texts(_ sound: UNNotificationSound) -> [String]? {
            guard let data = try? NSKeyedArchiver.archivedData(withRootObject: sound, requiringSecureCoding: false),
                  let archive = try? PropertyListSerialization.propertyList(from: data, options: [], format: nil) as? [String: Any],
                  let objects = archive["$objects"] as? [Any] else { return nil }
            return objects.compactMap { $0 as? String }.sorted()
        }
        let ways: [(name: String, same: (UNNotificationSound, UNNotificationSound) -> Bool)] = [
            ("isEqual", { $0.isEqual($1) }),
            ("the texts in their archives", { one, other in texts(one).map { $0 == texts(other) } ?? false })
        ]
        var used = 0
        for way in ways {
            let bowls = way.same(named(files[2]), named(files[2])), defaults = way.same(.default, .default)
            let bowlAndDefault = way.same(named(files[2]), .default), bowlAndSoft = way.same(named(files[2]), named(files[0]))
            let tells = bowls && defaults && !bowlAndDefault && !bowlAndSoft
            let end = way.same(sounds[2], named(files[2])), endAndDefault = way.same(sounds[2], .default)
            let phase = way.same(sounds[0], named(files[0])), missing = way.same(sounds[1], .default)
            probe("sounds compared by " + way.name + ": two of bowl.wav \(bowls), two of the system's \(defaults), bowl.wav and the system's "
                + "\(bowlAndDefault), bowl.wav and bowl-soft.wav \(bowlAndSoft), so it " + (tells ? "tells" : "does not tell")
                + " | the end's is bowl.wav \(end), the system's \(endAndDefault), a phase's is bowl-soft.wav \(phase), a missing file's is the system's \(missing)")
            guard tells else { continue }
            used += 1
            XCTAssertTrue(end, "the end does not carry bowl.wav, by " + way.name)
            XCTAssertFalse(endAndDefault, "the end carries the system's sound, by " + way.name)
            XCTAssertTrue(phase, "a phase end does not carry bowl-soft.wav, by " + way.name)
            XCTAssertTrue(missing, "a sound that is not there is not the system's, by " + way.name)
        }
        if used == 0 { probe("sounds compared: no way tells two sounds apart, so nothing is held here about the requests' sounds") }
    }

    /// A notice without a sound is a request without one, not one with the system's. All else is the same, so
    /// it is shown as any other. The probe line says what was seen, beside the same two with their sound.
    @MainActor
    func testWhereTheBowlIsNotHeardARequestHasNoSound() throws {
        let date = Date(), start = Int(date.timeIntervalSince1970 * 1000)
        let heard = [
            EndNotice(kind: .phase(.work), at: start + 3_600_000, title: "Work is over", body: "Rest", sound: EndSchedule.phaseSound),
            EndNotice(kind: .end, at: start + 7_200_000, title: "Time is up", body: "The glass has run out.", sound: EndSchedule.endSound)
        ]
        let silent = heard.map { EndNotice(kind: $0.kind, at: $0.at, title: $0.title, body: $0.body, sound: nil) }
        let with = EndNotifications.requests(for: heard, at: date), without = EndNotifications.requests(for: silent, at: date)
        func sounds(_ requests: [UNNotificationRequest]) -> String {
            return requests.map { $0.identifier + ($0.content.sound == nil ? " none" : " a sound") }.joined(separator: ", ")
        }
        probe("sounds of the requests: the bowl heard: " + sounds(with) + " | not heard: " + sounds(without))
        XCTAssertEqual(with.filter { $0.content.sound != nil }.count, 2)
        XCTAssertEqual(without.filter { $0.content.sound != nil }.count, 0, "a request has a sound where the page rings no bowl")
        XCTAssertEqual(without.map { $0.identifier }, with.map { $0.identifier })
        XCTAssertEqual(without.map { $0.content.title }, ["Work is over", "Time is up"])
        XCTAssertEqual(without.map { $0.content.body }, ["Rest", "The glass has run out."])
        XCTAssertEqual(without.compactMap { ($0.trigger as? UNTimeIntervalNotificationTrigger)?.timeInterval.rounded() }, [3600, 7200])
    }

    /// With the app on the screen: shown, with a sound only if it has one; one that was taken back not at all.
    func testOneThatComesInFrontIsShownWithASoundOnlyIfItHasOne() {
        XCTAssertEqual(EndNotifications.presentation(isOut: true, hasSound: true), [.banner, .list, .sound])
        XCTAssertEqual(EndNotifications.presentation(isOut: true, hasSound: false), [.banner, .list])
        XCTAssertEqual(EndNotifications.presentation(isOut: false, hasSound: true), [])
        XCTAssertEqual(EndNotifications.presentation(isOut: false, hasSound: false), [])
    }

    @MainActor
    func testThereIsANameForEachOfTheMost() {
        XCTAssertEqual(Set(EndNotifications.phaseIdentifiers + [EndNotifications.endIdentifier]).count, EndSchedule.most)
    }

    func testOnlyAYesIsAYes() {
        XCTAssertTrue(EndNotifications.allows(.authorized))
        XCTAssertFalse(EndNotifications.allows(.denied))
        XCTAssertFalse(EndNotifications.allows(.notDetermined))
    }

    /// The bowl's two files are where the system looks for a notification's sound: at the root of the
    /// app, not in a folder of it. Without them the app would work, but with the system's own sound.
    @MainActor
    func testTheTwoSoundsAreAtTheRootOfTheApp() {
        XCTAssertFalse(EndNotifications.isInTheBundle("no-such-sound.wav"))
        let files = [EndSchedule.endSound, EndSchedule.phaseSound]
        probe("notification sounds in the bundle: " + files.map { $0 + (EndNotifications.isInTheBundle($0) ? " yes" : " no") }.joined(separator: ", "))
        for file in files {
            XCTAssertTrue(EndNotifications.isInTheBundle(file), file + " is not at the root of the app")
        }
    }

    /// The system answers for each request, permission or not. Without permission it answers as if it had
    /// taken them and keeps none (seen in the simulator of iOS 26.5), so its answer alone says nothing:
    /// that is why the shell asks for the permission's state before it schedules. That is the case in the
    /// job, and nothing is shown there about taking them back: `after` is empty whatever takeBack() does.
    /// TakenBackTests shows it, in the job too, with permission. Only on a simulator that already has it
    /// does this test show it as well.
    @MainActor
    func testTheSystemAnswersWithoutPermission() throws {
        let center = UNUserNotificationCenter.current()
        let notifier = EndNotifications.shared
        let handedOver = expectation(description: "the system has answered for both")
        var isEndTaken = false
        notifier.schedule(notices(from: Int(Date().timeIntervalSince1970 * 1000))) { isTaken in
            isEndTaken = isTaken
            handedOver.fulfill()
        }
        wait(for: [handedOver], timeout: 60)
        let before = waiting(in: center)
        notifier.takeBack(keepingTheEnd: false)

        // (taking back has no answer of its own, so it is looked at until it is done)
        var after = waiting(in: center)
        for _ in 1...20 where !after.isEmpty {
            Thread.sleep(forTimeInterval: 0.5)
            after = waiting(in: center)
        }
        let allowed = permission(in: center)
        probe("notifications handed to the system: permission " + allowed
            + ", the end's " + (isEndTaken ? "taken" : "refused") + ", waiting " + (before.isEmpty ? "none" : before.joined(separator: " ")))
        if allowed == "granted" {
            XCTAssertTrue(isEndTaken, "with permission the system refused the end's")
            XCTAssertEqual(before, ["hourglass.glass.end", "hourglass.glass.phase.1"])
        } else if allowed == "not asked" || allowed == "denied" {
            XCTAssertEqual(before, [], "without permission the system kept some")
        }
        XCTAssertEqual(after, [], "left behind")
        if ProcessInfo.processInfo.environment["HOURGLASS_FRESH"] == "1" {
            XCTAssertEqual(allowed, "not asked", "on the job's fresh simulator somebody was asked before the first Start")
        }
    }

    // MARK: Helpers

    /// One phase end in an hour, and the end in two.
    private func notices(from start: Int) -> [EndNotice] {
        return [
            EndNotice(kind: .phase(.work), at: start + 3_600_000, title: "Work is over", body: "Rest", sound: "no-such-sound.wav"),
            EndNotice(kind: .end, at: start + 7_200_000, title: "Time is up", body: "The glass has run out.", sound: "bowl.wav")
        ]
    }

    /// What an answer that comes on another thread is put into.
    private final class Box: @unchecked Sendable {
        var names: [String] = []
        var word = "not told"
    }

    /// The names of ours that wait, in order.
    @MainActor
    private func waiting(in center: UNUserNotificationCenter) -> [String] {
        let answered = expectation(description: "the system has told what waits")
        let box = Box()
        center.getPendingNotificationRequests { @Sendable requests in
            box.names = requests.map { $0.identifier }.filter { $0.hasPrefix("hourglass.glass.") }.sorted()
            answered.fulfill()
        }
        wait(for: [answered], timeout: 60)
        return box.names
    }

    @MainActor
    private func permission(in center: UNUserNotificationCenter) -> String {
        let answered = expectation(description: "the system has told the permission")
        let box = Box()
        center.getNotificationSettings { @Sendable settings in
            switch settings.authorizationStatus {
            case .notDetermined: box.word = "not asked"
            case .denied: box.word = "denied"
            case .authorized: box.word = "granted"
            default: box.word = "another"
            }
            answered.fulfill()
        }
        wait(for: [answered], timeout: 60)
        return box.word
    }
}
