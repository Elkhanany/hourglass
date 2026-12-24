import UIKit
import UserNotifications
import XCTest
@testable import Hourglass

/// The system itself gives the end's notifications back (#95): those that wait, and those it has shown.
///
/// Without permission the system answers as if it had taken a request and keeps none, so there is
/// nothing to take back. A unit test cannot answer the system's question. So these tests are a target
/// of their own, the last of the scheme (ios/project.json): in the job the smoke test has answered with
/// "Allow" by then, and the app is installed over itself, which keeps the answer. They ask nobody, and
/// no test comes after them that they could disturb. In the job they fail if the permission is not
/// there. Anywhere else they are skipped then, and say so.
final class TakenBackTests: XCTestCase {
    /// Two notifications hours away: each way of taking them back leaves what it should, and no more.
    @MainActor
    func testWhatWaitsIsTakenBack() throws {
        try needPermission()
        let notifier = EndNotifications.shared
        defer { notifier.takeBack(keepingTheEnd: false) }
        let start = Int(Date().timeIntervalSince1970 * 1000)
        let phase = EndNotice(kind: .phase(.work), at: start + 3_600_000, title: "Work is over", body: "Rest", sound: EndSchedule.phaseSound)
        let end = EndNotice(kind: .end, at: start + 7_200_000, title: "Time is up", body: "The glass has run out.", sound: EndSchedule.endSound)

        XCTAssertTrue(handOver([phase, end]), "with permission the system refused the end's")
        let both = look(for: TakenBackTests.both, at: .waiting)
        XCTAssertEqual(both, TakenBackTests.both, "with permission both must wait: else nothing is shown here")

        notifier.takeBack(keepingTheEnd: true)
        let kept = look(for: [EndNotifications.endIdentifier], at: .waiting)
        XCTAssertEqual(kept, [EndNotifications.endIdentifier], "all but the end's")

        notifier.takeBack(keepingTheEnd: false)
        let left = look(for: [], at: .waiting)
        XCTAssertEqual(left, [], "left behind")

        XCTAssertTrue(handOver([phase, end]))
        XCTAssertEqual(look(for: TakenBackTests.both, at: .waiting), TakenBackTests.both)
        notifier.withdraw()
        let withdrawn = look(for: [], at: .waiting)
        XCTAssertEqual(withdrawn, [], "left behind by withdraw()")
        log("taken back: waiting " + words(both) + "; without the phase's " + words(kept) + "; without all " + words(left)
            + "; after withdraw() " + words(withdrawn))
    }

    /// One that has come is shown, as the end's is on a return in its last second, and is taken away again.
    @MainActor
    func testWhatIsShownIsTakenBack() throws {
        try needPermission()
        let notifier = EndNotifications.shared
        defer { notifier.takeBack(keepingTheEnd: false) }
        let end = EndNotice(kind: .end, at: Int(Date().timeIntervalSince1970 * 1000) + 1500, title: "Time is up",
                            body: "The glass has run out.", sound: EndSchedule.endSound)
        XCTAssertTrue(handOver([end]), "with permission the system refused the end's")
        let shown = look(for: [EndNotifications.endIdentifier], at: .shown)
        XCTAssertEqual(shown, [EndNotifications.endIdentifier], "it has not been shown: nothing is shown here about taking it away")

        notifier.takeBack(keepingTheEnd: true)
        pause(1)
        let kept = look(for: [EndNotifications.endIdentifier], at: .shown)
        XCTAssertEqual(kept, [EndNotifications.endIdentifier], "the end's must stay")

        notifier.takeBack(keepingTheEnd: false)
        let left = look(for: [], at: .shown)
        XCTAssertEqual(left, [], "left behind")
        log("taken back: shown " + words(shown) + "; kept " + words(kept) + "; without all " + words(left))
    }

    /// One without a sound is shown all the same, and has none in the system either.
    @MainActor
    func testOneWithoutASoundIsShownToo() throws {
        try needPermission()
        let notifier = EndNotifications.shared
        defer { notifier.takeBack(keepingTheEnd: false) }
        let end = EndNotice(kind: .end, at: Int(Date().timeIntervalSince1970 * 1000) + 1500, title: "Time is up",
                            body: "The glass has run out.", sound: nil)
        XCTAssertTrue(handOver([end]), "with permission the system refused the end's")
        let shown = look(for: [EndNotifications.endIdentifier], at: .shown)
        let sounds = shownSounds()
        log("shown without a sound: " + words(shown) + ", with a sound " + words(sounds))
        XCTAssertEqual(shown, [EndNotifications.endIdentifier], "one without a sound has not been shown")
        XCTAssertEqual(sounds, [], "it has a sound")
    }

    // MARK: Helpers

    @MainActor private static let both = [EndNotifications.endIdentifier, EndNotifications.phaseIdentifiers[0]].sorted()

    private struct Trouble: Error, CustomStringConvertible {
        let description: String
    }

    private enum Place {
        case waiting
        case shown
    }

    /// What an answer that comes on another thread is put into.
    private final class Box: @unchecked Sendable {
        var names: [String] = []
        var status = UNAuthorizationStatus.notDetermined
    }

    /// Waits until the app is up, then holds that notifications are allowed.
    @MainActor
    private func needPermission() throws {
        // The app takes everything back as it becomes active. That must be over, or it would take these
        // too. Once the page has told its session, the launch is long past it.
        let end = Date().addingTimeInterval(150)
        while !isUp && Date() < end { pause(0.25) }
        guard isUp else { throw Trouble(description: "the app was not active with its page after 150 s") }
        pause(1)

        let answered = expectation(description: "the system has told the permission")
        let box = Box()
        UNUserNotificationCenter.current().getNotificationSettings { @Sendable settings in
            box.status = settings.authorizationStatus
            answered.fulfill()
        }
        wait(for: [answered], timeout: 60)
        let isFresh = ProcessInfo.processInfo.environment["HOURGLASS_FRESH"] == "1"
        guard box.status != .authorized else { return }
        let words = "notifications are not allowed here (status \(box.status.rawValue))"
        log("taken back: " + words)
        if isFresh {
            throw Trouble(description: words + ", though the smoke test comes first and answers with \"Allow\": look at the order "
                + "of the targets, at the smoke test, and whether the answer outlives the app's next installation")
        }
        throw XCTSkip(words + ": run the smoke test first")
    }

    /// The scene is active, and the page has told its session.
    @MainActor
    private var isUp: Bool {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        let shell = scenes.flatMap { $0.windows }.compactMap { $0.rootViewController as? WebShell }.first
        return scenes.contains { $0.activationState == .foregroundActive } && shell?.bridge.endSignal.latest != nil
    }

    /// Gives whether the system took the end's.
    @MainActor
    private func handOver(_ notices: [EndNotice]) -> Bool {
        let answered = expectation(description: "the system has answered for all")
        var isEndTaken = false
        EndNotifications.shared.schedule(notices) { isTaken in
            isEndTaken = isTaken
            answered.fulfill()
        }
        wait(for: [answered], timeout: 60)
        return isEndTaken
    }

    /// The names of ours that wait or are shown, in order. The system does its work a little later, so
    /// it is looked at until they are those wanted, for up to 20 s. Gives the last look, right or not.
    @MainActor
    private func look(for wanted: [String], at place: Place) -> [String] {
        var names = read(place)
        for _ in 1...40 where names != wanted {
            pause(0.5)
            names = read(place)
        }
        return names
    }

    @MainActor
    private func read(_ place: Place) -> [String] {
        let center = UNUserNotificationCenter.current()
        let answered = expectation(description: "the system has told what is there")
        let box = Box()
        switch place {
        case .waiting:
            center.getPendingNotificationRequests { @Sendable requests in
                box.names = requests.map { $0.identifier }
                answered.fulfill()
            }
        case .shown:
            center.getDeliveredNotifications { @Sendable notifications in
                box.names = notifications.map { $0.request.identifier }
                answered.fulfill()
            }
        }
        wait(for: [answered], timeout: 60)
        return box.names.filter { $0.hasPrefix(EndNotifications.prefix) }.sorted()
    }

    /// The names of ours that are shown and have a sound.
    @MainActor
    private func shownSounds() -> [String] {
        let answered = expectation(description: "the system has told what is shown")
        let box = Box()
        UNUserNotificationCenter.current().getDeliveredNotifications { @Sendable notifications in
            box.names = notifications.filter { $0.request.content.sound != nil }.map { $0.request.identifier }
            answered.fulfill()
        }
        wait(for: [answered], timeout: 60)
        return box.names.filter { $0.hasPrefix(EndNotifications.prefix) }
    }

    /// Lets the app go on for a moment: an expectation that nothing fulfils, on a waiter of its own, which fails no test.
    @MainActor
    private func pause(_ seconds: TimeInterval) {
        _ = XCTWaiter().wait(for: [XCTestExpectation(description: "a moment")], timeout: seconds)
    }

    private func words(_ names: [String]) -> String {
        return names.isEmpty ? "none" : names.joined(separator: " ")
    }

    /// To the job's log, and beside the test in the result bundle.
    private func log(_ words: String) {
        let line = "HOURGLASS-PROBE " + words
        print(line)
        fflush(nil)
        let attachment = XCTAttachment(string: line)
        attachment.name = "probe"
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
