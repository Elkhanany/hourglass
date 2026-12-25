import XCTest

/// The app as a person meets it (#94): the page is there, a tap on the glass starts it, and the
/// sand flows. It passes with either sand. The waits are long, because a cold simulator on a
/// shared machine is slow, and every failure says what the page did show. For that the test must
/// outlive its own waits, 654 s in all: the job stops a test after 780 s (.github/workflows/ios.yml).
/// Whoever makes a wait longer looks there too.
final class SmokeTests: XCTestCase {
    private static let waiting = "Tap the glass to begin"
    private static let running = "Flowing"
    /// What the state line says of a glass that has been started (STATUS in app.js).
    private static let started = [running, "Paused", "Turning", "tap to begin again"]
    /// The notes of a page that could not start: in a browser, in the app (docs/design/bridge.md 3),
    /// and the shell's own.
    private static let notes = ["Hourglass is updating", "Hourglass could not start", "Hourglass has stopped"]

    @MainActor
    func testATapOnTheGlassStartsIt() {
        let app = XCUIApplication()
        app.launch()
        guard app.webViews.firstMatch.waitForExistence(timeout: 180) else {
            keepScreen(of: app, as: "no-web-view")
            XCTFail("no web view after 180 s. The app's own tree: " + app.debugDescription)
            return
        }

        // The words stand in index.html before any script has run, and a tap then is lost. The
        // durations under the glass have their labels from app.js: with them the page has started.
        var seen = watch(app, seconds: 180) {
            $0.says("minutes") && ($0.says(SmokeTests.waiting) || SmokeTests.hasStarted($0))
        }
        if !seen.says("minutes") { log("the durations' labels were not found: the tap may come before the page has started") }
        if SmokeTests.hasStarted(seen) && !seen.says(SmokeTests.waiting) && seen.says("minutes"), let reset = seen.thing("Reset") {
            // A second run on one simulator: the page brought its last glass back.
            log("the page came up with an earlier glass; Reset is tapped")
            tap(reset, in: app)
            seen = watch(app, seconds: 60) { $0.says(SmokeTests.waiting) }
        }
        keepScreen(of: app, as: "launched")
        assertNoNote(seen)
        guard seen.says(SmokeTests.waiting) else {
            XCTFail("\"" + SmokeTests.waiting + "\" was not found. The page showed " + seen.description)
            return
        }

        // On a new install the first launch's tips lie over the upper bulb. In the job the unit tests
        // have usually used them up already, so a tap with a tip showing is not what this tries. (They
        // take no touch: such a tap goes through to the glass.) The point is on the glass, a little
        // above its neck. A second tap comes only if the page still waits, and long after the first
        // (two in quick succession are a knock, which starts nothing).
        // The first start is also when the app asks for permission to send notifications (#95). That
        // alert is the system's, not the app's, and lies over the app: it is looked for at every look
        // at the page. It comes once on a simulator, so the test must pass without it too, but not in the
        // job: there the simulator is new and no test before this one asks, so it must come, and not
        // before the tap. The job says so (.github/workflows/ios.yml sets TEST_RUNNER_HOURGLASS_FRESH,
        // which reaches the test without its first two words).
        let isFresh = ProcessInfo.processInfo.environment["HOURGLASS_FRESH"] == "1"
        log("a fresh simulator, by the job's word: " + (isFresh ? "yes" : "no"))
        if isFresh {
            XCTAssertFalse(SmokeTests.permissionAlert.exists, "the system asks about something before the glass is tapped")
        }
        var isAnswered = false
        for attempt in 1...3 {
            app.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.42)).tap()
            seen = watch(app, seconds: 60) {
                if !isAnswered { isAnswered = self.answerThePermissionAlert() }
                return $0.says(SmokeTests.running)
            }
            if seen.says(SmokeTests.running) || !seen.says(SmokeTests.waiting) { break }
            log("tap \(attempt) did not start the glass")
        }
        // The glass may be seen to run before the alert is there.
        let latest = Date().addingTimeInterval(10)
        while !isAnswered && Date() < latest {
            Thread.sleep(forTimeInterval: 0.5)
            isAnswered = answerThePermissionAlert()
        }
        if !isAnswered { log("permission alert: none came within 10 s of the start") }
        if isFresh {
            XCTAssertTrue(isAnswered, "the first start of a glass did not bring up the system's question about notifications, "
                + "or it did not go away: without it nobody is ever sent one")
        }
        // A moment for the opening to lift and the sand to fall, so that the picture shows it.
        Thread.sleep(forTimeInterval: 4)
        keepScreen(of: app, as: "flowing")
        XCTAssertTrue(seen.says(SmokeTests.running),
                      "\"" + SmokeTests.running + "\" was not found after the tap. The page showed " + seen.description)
        assertNoNote(PageSeen(app))

        logWhichSand(in: app)
    }

    // MARK: Helpers

    private static func hasStarted(_ seen: PageSeen) -> Bool {
        return started.contains { seen.says($0) }
    }

    /// Looks at the page until it shows what is waited for, or the time is up. Gives the last look.
    @MainActor
    private func watch(_ app: XCUIApplication, seconds: TimeInterval, until done: (PageSeen) -> Bool) -> PageSeen {
        let end = Date().addingTimeInterval(seconds)
        var seen = PageSeen(app)
        while !done(seen) && Date() < end {
            Thread.sleep(forTimeInterval: 1)
            seen = PageSeen(app)
        }
        return seen
    }

    /// Taps a place, not an element: an element that cannot be tapped would fail the test by itself.
    @MainActor
    private func tap(_ thing: PageSeen.Thing, in app: XCUIApplication) {
        app.coordinate(withNormalizedOffset: CGVector(dx: 0, dy: 0))
            .withOffset(CGVector(dx: thing.frame.midX, dy: thing.frame.midY))
            .tap()
    }

    /// Where the system's question is, if it is on the screen.
    @MainActor
    private static var permissionAlert: XCUIElement {
        return XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
    }

    /// Answers the system's question about notifications, if it is on the screen, with "Allow", and
    /// waits until it has gone, up to 10 s. Gives whether it was there and has gone. An alert that an app is known
    /// to bring up is looked for where it is, in SpringBoard: an interruption monitor is only for one
    /// that stands in a test's way.
    @MainActor
    private func answerThePermissionAlert() -> Bool {
        let alert = SmokeTests.permissionAlert
        guard alert.exists else { return false }
        let words = alert.label
        let labels = alert.buttons.allElementsBoundByIndex.map { $0.label }
        let shown = "\"" + words + "\", with the buttons \"" + labels.joined(separator: "\", \"") + "\""
        // (any answer will do for this test, if "Allow" is not there)
        guard let answer = labels.first(where: { $0 == "Allow" }) ?? labels.last else { return false }
        alert.buttons.matching(identifier: answer).firstMatch.tap()
        let end = Date().addingTimeInterval(10)
        while alert.exists && Date() < end { Thread.sleep(forTimeInterval: 0.5) }
        log("permission alert: " + shown + "; \"" + answer + "\" was tapped" + (alert.exists ? ", and it is still there" : ""))
        return !alert.exists
    }

    private func assertNoNote(_ seen: PageSeen) {
        for note in SmokeTests.notes {
            XCTAssertFalse(seen.says(note), "the note \"" + note + "\" is shown. The page showed " + seen.description)
        }
    }

    /// Which sand ran: only the About sheet says it, which opens from the foot of Tune's Settings tab. Never a failure.
    @MainActor
    private func logWhichSand(in app: XCUIApplication) {
        guard let tune = PageSeen(app).thing("Tune:") else {
            log("sand: not told, the Tune button was not found")
            return
        }
        tap(tune, in: app)
        guard let settings = atRest("Settings", in: app) else {
            log("sand: not told, the Settings tab was not found. The page showed " + PageSeen(app).description)
            return
        }
        tap(settings, in: app)
        guard let about = broughtIntoView("About", in: app) else {
            log("sand: not told, the way to About was not found. The page showed " + PageSeen(app).description)
            return
        }
        tap(about, in: app)
        let seen = watch(app, seconds: 30) { $0.says("each one simulated") }
        if seen.says("simulated on the graphics chip") {
            log("sand: Real sand")
        } else if seen.says("each one simulated") {
            log("sand: the classic sand")
        } else {
            log("sand: not told. The page showed " + seen.description)
        }
    }

    /// The first thing whose label begins so, once it stands still (a sheet slides, a tab scrolls): up to 10 s.
    @MainActor
    private func atRest(_ beginning: String, in app: XCUIApplication) -> PageSeen.Thing? {
        let end = Date().addingTimeInterval(10)
        var last = PageSeen(app).thing(beginning)
        while Date() < end {
            Thread.sleep(forTimeInterval: 0.5)
            let now = PageSeen(app).thing(beginning)
            if let now = now, let last = last, now.frame == last.frame { return now }
            last = now
        }
        return nil
    }

    /// The same, scrolled to: the open sheet is drawn up by a finger until the thing is on the screen, clear of its lower edge.
    @MainActor
    private func broughtIntoView(_ beginning: String, in app: XCUIApplication) -> PageSeen.Thing? {
        for _ in 0..<8 {
            guard let thing = atRest(beginning, in: app) else { return nil }
            if thing.frame.midY < app.frame.maxY - 60 { return thing }
            let low = app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.88))
            let high = app.coordinate(withNormalizedOffset: CGVector(dx: 0.3, dy: 0.72))
            low.press(forDuration: 0.05, thenDragTo: high)
        }
        return nil
    }

    /// A picture kept in the result bundle, whether the test passes or not.
    @MainActor
    private func keepScreen(of app: XCUIApplication, as name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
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
