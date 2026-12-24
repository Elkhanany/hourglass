import UIKit
import WebKit
import XCTest
@testable import Hourglass

/// The bridge between the page and the shell (docs/design/bridge.md), first by itself and then in
/// the app's own web view.
final class BridgeTests: XCTestCase {
    // MARK: By itself

    /// The native mode object is set before any script of the page, and holds the settings of the last message.
    @MainActor
    func testTheNativeModeObjectIsSetAtTheStartAndFollowsTheSettings() throws {
        let suite = "hourglass-bridge-tests"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defaults.removePersistentDomain(forName: suite)
        defer { defaults.removePersistentDomain(forName: suite) }

        let bridge = Bridge(settings: SettingsMirror(defaults: defaults))
        let controller = WKUserContentController()
        bridge.install(on: controller)
        XCTAssertEqual(controller.userScripts.count, 1)
        let first = try XCTUnwrap(controller.userScripts.first)
        XCTAssertEqual(first.injectionTime, .atDocumentStart)
        XCTAssertTrue(first.isForMainFrameOnly)
        XCTAssertTrue(first.source.hasPrefix("window.HourglassNative = Object.freeze({"), first.source)
        XCTAssertFalse(first.source.contains("sahara"), first.source)

        bridge.take(.settings(json: "{\"theme\":\"sahara\"}"))
        XCTAssertEqual(bridge.settings.kept, "{\"theme\":\"sahara\"}")
        XCTAssertEqual(controller.userScripts.count, 1, "the old script must go")
        XCTAssertEqual(controller.userScripts.first?.injectionTime, .atDocumentStart)
        XCTAssertTrue(controller.userScripts.first?.source.contains("sahara") == true, "the next load is not given the settings")
    }

    /// The end's notification stands in for the page's haptic too: the buzz for an end that was signalled
    /// while the app was away is left out, also if it comes only now. Back before the end, it is played.
    @MainActor
    func testAnEndSignalledWhileAwayIsNotFeltOnTheWayBack() throws {
        let suite = "hourglass-bridge-tests"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }
        let start = 1_798_024_412_000, end = 1_798_024_472_000
        let buzz = PageMessage.buzz(pattern: [16, 110, 16, 110, 42], endAt: end + 1)

        for (back, played) in [(end + 5000, [HapticPattern.Kind]()), (end - 5000, [HapticPattern.Kind.success])] {
            let clock = Clock(start), taps = Taps()
            let signal = EndSignal(notifier: Yes(), now: { clock.now }, later: { _, _ in })
            let bridge = Bridge(settings: SettingsMirror(defaults: defaults), endSignal: signal, haptics: Haptics(player: taps))
            let message: [String: Any] = ["at": start, "state": "running", "held": false, "durationMs": 60_000, "rounds": 1,
                                          "remainingMs": 60_000, "endsAt": end, "phases": [Any]()]
            bridge.take(.session(try XCTUnwrap(GlassSession(message: message))))
            var isDone = false
            bridge.wentAway { isDone = true }
            XCTAssertTrue(isDone, "the app's time in the background must be given back")
            clock.now = back
            bridge.cameBack()
            bridge.take(buzz)
            XCTAssertEqual(taps.played, played, "back \(back - end) ms after the end")
        }
    }

    /// The settings reach the notifications: those kept from an earlier run, then those of each message, the
    /// last one before the page's answer to wentAway() too.
    @MainActor
    func testTheEndsSoundFollowsTheSettingsThePageTells() throws {
        let suite = "hourglass-bridge-tests"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defaults.removePersistentDomain(forName: suite)
        defer { defaults.removePersistentDomain(forName: suite) }
        func made() -> Bridge {
            return Bridge(settings: SettingsMirror(defaults: defaults), endSignal: EndSignal(notifier: Yes()), haptics: Haptics(player: Taps()))
        }

        let bridge = made()
        XCTAssertTrue(bridge.endSignal.bowlIsHeard, "a new install")
        bridge.take(.settings(json: "{\"muted\":true}"))
        XCTAssertFalse(bridge.endSignal.bowlIsHeard, "muted")
        XCTAssertFalse(made().endSignal.bowlIsHeard, "muted in an earlier run of the app")
        bridge.take(.settings(json: "{\"muted\":false}"))
        XCTAssertTrue(bridge.endSignal.bowlIsHeard, "not muted any more")
        bridge.take(.settings(json: "{\"muted\":false,\"bowlLevel\":0}"))
        XCTAssertFalse(bridge.endSignal.bowlIsHeard, "Bowl at 0")
    }

    // MARK: In the app

    /// The tests run in the app, whose own web view shows the page meanwhile. The page must have been
    /// told that it is bundled, and must have told its session and its settings. It works with either
    /// sand. No second shell is made for it: that one would share this one's storage.
    @MainActor
    func testThePageAndTheShellHearEachOther() throws {
        let shell = try XCTUnwrap(waitFor(60) { self.appsShell() }, "the app shows no WebShell")
        let session = try XCTUnwrap(waitFor(150) { shell.bridge.endSignal.latest }, "the page has told no session after 150 s")
        XCTAssertGreaterThan(session.at, 0)
        XCTAssertGreaterThan(session.durationMs, 0)

        let answer = try TestPage.run("""
            const page = window.Hourglass || {}, native = page.native || {}, shell = page.shell || {};
            return {
              contract: native.contract || 0,
              platform: native.platform || '',
              version: native.version || '',
              build: native.build || '',
              calls: Object.keys(shell).filter(function (name) { return typeof shell[name] === 'function'; }).sort().join(' ')
            };
            """, in: shell.webView, seconds: 30)
        let seen = try XCTUnwrap(answer as? [String: Any], "\(answer)")
        XCTAssertEqual(seen["contract"] as? Int, NativeMode.contract, "the page does not know that it is in the app: \(seen)")
        XCTAssertEqual(seen["platform"] as? String, "ios")
        XCTAssertEqual(seen["version"] as? String, Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String)
        XCTAssertEqual(seen["build"] as? String, Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String)
        XCTAssertEqual(seen["calls"] as? String, "cameBack endSignalled interruptionEnded quickAction wentAway")

        // A call as the shell makes it. The page is on the screen, so there is nothing for this one to do.
        let taken = try TestPage.run("return " + PageCall.cameBack.script + ";", in: shell.webView, seconds: 30)
        XCTAssertEqual(taken as? Bool, true, "the page did not take cameBack(): \(taken)")
    }

    /// The page is told of an end that the shell signalled, or it would ring it too: on the way back and
    /// before cameBack(), and, while the page may still run, in the last second before the end. For this
    /// the app's own web view is given to a bridge of the test's, with a clock of its own and nothing of
    /// the system's, and the page's functions are changed for some that write down their calls. That can
    /// only be done once the page has started, for it sets them itself.
    @MainActor
    func testThePageIsToldOfAnEndThatWasSignalled() throws {
        let shell = try XCTUnwrap(waitFor(60) { self.appsShell() }, "the app shows no WebShell")
        _ = try XCTUnwrap(waitFor(150) { shell.bridge.endSignal.latest }, "the page has told no session after 150 s")
        let suite = "hourglass-bridge-tests"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suite))
        defer { defaults.removePersistentDomain(forName: suite) }

        defer { _ = try? TestPage.run(BridgeTests.stopWritingDown, in: shell.webView, seconds: 30) }
        _ = try TestPage.run(BridgeTests.writeDownTheCalls, in: shell.webView, seconds: 30)

        let start = 1_798_024_412_000, end = 1_798_024_472_000
        let message: [String: Any] = ["at": start, "state": "running", "held": false, "durationMs": 60_000, "rounds": 1,
                                      "remainingMs": 60_000, "endsAt": end, "phases": [Any]()]
        let session = try XCTUnwrap(GlassSession(message: message))
        /// A bridge that has gone away with the glass running, and its clock.
        func away() -> (Bridge, Clock) {
            let clock = Clock(start)
            let signal = EndSignal(notifier: Yes(), now: { clock.now }, later: { _, work in clock.putOff.append(work) })
            let bridge = Bridge(settings: SettingsMirror(defaults: defaults), endSignal: signal, haptics: Haptics(player: Taps()))
            bridge.webView = shell.webView
            bridge.take(.session(session))
            let gone = expectation(description: "the page has answered wentAway()")
            bridge.wentAway { gone.fulfill() }
            wait(for: [gone], timeout: 60)
            return (bridge, clock)
        }

        // Back after the end, the app having been stopped meanwhile.
        let (late, lateClock) = away()
        lateClock.now = end + 5000
        late.cameBack()
        XCTAssertEqual(try callsWrittenDown(in: shell.webView), ["wentAway", "endSignalled \(end)", "cameBack"], "back after the end")

        // Still running a second before the end: told then, with nobody back.
        let (near, nearClock) = away()
        XCTAssertEqual(try callsWrittenDown(in: shell.webView), ["wentAway"], "long before the end")
        nearClock.now = end - 1000
        nearClock.putOff.forEach { $0() }
        XCTAssertEqual(try callsWrittenDown(in: shell.webView), ["endSignalled \(end)"], "a second before the end")
        near.cameBack()

        // Back long before the end: the page rings it itself.
        _ = try callsWrittenDown(in: shell.webView)
        let (early, earlyClock) = away()
        earlyClock.now = end - 30_000
        early.cameBack()
        XCTAssertEqual(try callsWrittenDown(in: shell.webView), ["wentAway", "cameBack"], "back before the end")
    }

    /// What the shell keeps is the text the page wrote to its own storage. The page tells it at most
    /// once a second, so it is looked at until the two are the same.
    @MainActor
    func testTheShellKeepsTheSettingsThePageWrote() throws {
        let shell = try XCTUnwrap(waitFor(60) { self.appsShell() }, "the app shows no WebShell")
        let kept = try XCTUnwrap(waitFor(150) { shell.bridge.settings.kept }, "the page has told no settings after 150 s")
        XCTAssertFalse(kept.isEmpty)

        var written = ""
        for _ in 1...20 {
            let answer = try TestPage.run("return localStorage.getItem('hourglass.settings.v1') || '';", in: shell.webView, seconds: 30)
            written = answer as? String ?? ""
            if !written.isEmpty && written == shell.bridge.settings.kept { break }
            pause(0.5)
        }
        XCTAssertFalse(written.isEmpty, "the page has written no settings")
        XCTAssertEqual(shell.bridge.settings.kept, written)
    }

    /// The glass stands between the top bar and the panel, whenever the safe areas came. The web view
    /// gives them to the page after its first frame; laid out without them, the glass is too large and
    /// lies over the clock and behind the panel until the page measures again, which it does by itself.
    @MainActor
    func testTheGlassStandsBetweenTheBars() throws {
        let shell = try XCTUnwrap(waitFor(60) { self.appsShell() }, "the app shows no WebShell")
        _ = try XCTUnwrap(waitFor(150) { shell.bridge.endSignal.latest }, "the page has told no session after 150 s")
        let top = Double(shell.webView.safeAreaInsets.top), bottom = Double(shell.webView.safeAreaInsets.bottom)
        XCTAssertGreaterThan(top, 0, "this simulator has no safe area: the test shows nothing")

        // The glass takes 1.2 s to settle, and a slow machine longer. The fault does not go away by itself.
        var seen: [String: Double] = [:]
        for _ in 1...40 {
            seen = try look(in: shell.webView)
            if fits(seen) && abs(seen["safeTop", default: -1] - top) < 1 { break }
            pause(0.5)
        }
        let told = seen.keys.sorted().map { $0 + " " + String(format: "%.1f", seen[$0, default: -1]) }.joined(separator: ", ")
        probe("layout, the app's own page: " + told)
        XCTAssertEqual(seen["safeTop", default: -1], top, accuracy: 1, told)
        XCTAssertEqual(seen["safeBottom", default: -1], bottom, accuracy: 1, told)
        XCTAssertTrue(fits(seen), "the glass is not between the bars: " + told)
    }

    /// The glass follows a change of the safe areas while the web view keeps its size, and no resize
    /// event is needed for it. This shows the page's own watch of #safe at work (safeMoved() in app.js,
    /// #145), whenever the areas came at the launch: they are made larger here, more at the top than at
    /// the bottom, so that a glass that stays where it was does not fit. The page measures again at a
    /// resize too, so there must have been none, from the browser or from a script: neither on window
    /// nor on visualViewport. That the count would have seen one is tried at the end.
    @MainActor
    func testTheSafeAreasChangeAndTheGlassFollows() throws {
        let shell = try XCTUnwrap(waitFor(60) { self.appsShell() }, "the app shows no WebShell")
        _ = try XCTUnwrap(waitFor(150) { shell.bridge.endSignal.latest }, "the page has told no session after 150 s")
        let webView = shell.webView
        let top = Double(webView.safeAreaInsets.top), bottom = Double(webView.safeAreaInsets.bottom)

        // The page lays out once more at its "load": that must be over, or it could pass for an answer to the change.
        defer { _ = try? TestPage.run(BridgeTests.stopCounting, in: webView, seconds: 30) }
        _ = try TestPage.run(BridgeTests.countResizes, in: webView, seconds: 60)
        let before = try settled(in: webView, top: top, bottom: bottom)
        guard shows(before, top: top, bottom: bottom), fits(before) else {
            XCTFail("the glass is not between the bars before anything is changed: " + words(before))
            return
        }
        let countedBefore = try numbers(BridgeTests.counted, in: webView)

        defer { putTheSafeAreasBack(shell, top: top, bottom: bottom) }
        shell.additionalSafeAreaInsets = UIEdgeInsets(top: 30, left: 0, bottom: 20, right: 0)
        let taken = waitFor(10) { abs(Double(webView.safeAreaInsets.top) - top - 30) < 1 ? true : nil }
        XCTAssertNotNil(taken, "the web view itself was not given the new safe areas: \(webView.safeAreaInsets)")

        var after = before
        for _ in 1...60 {
            after = try look(in: webView)
            if shows(after, top: top + 30, bottom: bottom + 20) { break }
            pause(0.5)
        }
        let came = shows(after, top: top + 30, bottom: bottom + 20)
        if came { after = try settled(in: webView, top: top + 30, bottom: bottom + 20) }
        let countedAfter = try numbers(BridgeTests.counted, in: webView)
        let sent = count("sent", countedBefore, countedAfter)
        let made = count("made", countedBefore, countedAfter)
        let viewport = count("viewport", countedBefore, countedAfter)
        let told = "before: " + words(before) + ", " + size(countedBefore)
            + " | after: " + words(after) + ", " + size(countedAfter)
            + " | resize events after the change (none is needed): \(sent) sent by a script"
            + ", \(made) made by the browser on window"
            + ", \(viewport) on visualViewport"
        probe("safe areas changed: " + told)

        guard came else {
            XCTFail("the web view did not pass the new safe areas on to the page, so nothing is shown about the glass: " + told)
            return
        }
        XCTAssertTrue(fits(after), "the glass did not follow the safe areas: " + told)
        XCTAssertEqual(sent, 0, "a script sent the window a resize, so the page's own watch is not shown: " + told)
        XCTAssertEqual(made, 0, "the browser sent the window a resize, so the page's own watch is not shown: " + told)
        XCTAssertEqual(viewport, 0, "visualViewport had a resize, so the page's own watch is not shown: " + told)

        // A count that sees nothing would say 0 too: one resize sent here on each must be counted, once.
        let tried = try numbers(BridgeTests.sendOneOfEach, in: webView)
        XCTAssertEqual(count("sent", countedAfter, tried), 1, "the count does not see a resize on window")
        XCTAssertEqual(count("viewport", countedAfter, tried), 1, "the count does not see a resize on visualViewport")
    }

    // MARK: Helpers

    /// The test's own clock, and the work put off by it.
    @MainActor
    private final class Clock {
        var now: Int
        var putOff: [@MainActor @Sendable () -> Void] = []
        init(_ now: Int) { self.now = now }
    }

    /// The phone's haptics, as a list.
    @MainActor
    private final class Taps: HapticPlayer {
        let isActive = true
        var played: [HapticPattern.Kind] = []
        func prepare(_ kind: HapticPattern.Kind) {}
        func play(_ kind: HapticPattern.Kind) { played.append(kind) }
    }

    /// The system's notifications, allowed and always taken.
    @MainActor
    private final class Yes: EndNotifying {
        func ask() {}
        func mayNotify(_ then: @escaping @MainActor @Sendable (Bool) -> Void) { then(true) }
        func schedule(_ notices: [EndNotice], _ then: @escaping @MainActor @Sendable (Bool) -> Void) { then(true) }
        func withdraw() {}
        func takeBack(keepingTheEnd: Bool) {}
    }

    /// Puts functions that write down their calls in the place of the page's own (window.Hourglass.shell).
    private static let writeDownTheCalls = """
        const page = window.Hourglass, own = page.shell, calls = [], written = {};
        Object.keys(own).forEach(function (name) {
          written[name] = function () { calls.push([name].concat(Array.from(arguments)).join(' ')); return true; };
        });
        window.hourglassCalls = { own: own, calls: calls };
        page.shell = written;
        return true;
        """

    private static let stopWritingDown = """
        const kept = window.hourglassCalls;
        if (!kept) return false;
        window.Hourglass.shell = kept.own;
        delete window.hourglassCalls;
        return true;
        """

    /// The calls since the last look. (The page takes the shell's calls and this in the order they are made.)
    @MainActor
    private func callsWrittenDown(in webView: WKWebView) throws -> [String] {
        let answer = try TestPage.run("return window.hourglassCalls.calls.splice(0);", in: webView, seconds: 30)
        return try XCTUnwrap(answer as? [String], "\(answer)")
    }

    /// The page's safe areas (the padding of #safe), the room between its bars and the box of its glass.
    private static let boxes = """
        const box = function (s) { return document.querySelector(s).getBoundingClientRect(); };
        const pad = getComputedStyle(document.getElementById('safe'));
        return {
          safeTop: parseFloat(pad.paddingTop), safeBottom: parseFloat(pad.paddingBottom),
          roomTop: box('#hud-top').bottom, roomBottom: box('#hud-bottom .panel').top,
          top: box('#zoom').top, bottom: box('#zoom').bottom
        };
        """

    /// Counts the resize events from here on, once the page has loaded. The page measures again at one
    /// of visualViewport too, so those are counted as well.
    private static let countResizes = """
        if (document.readyState !== 'complete') {
          await new Promise(function (resolve) { addEventListener('load', resolve, { once: true }); });
        }
        const seen = { sent: 0, made: 0, viewport: 0 };
        seen.onWindow = function (event) { if (event.isTrusted) seen.made += 1; else seen.sent += 1; };
        seen.onViewport = function () { seen.viewport += 1; };
        window.hourglassResizes = seen;
        window.addEventListener('resize', seen.onWindow);
        if (window.visualViewport) window.visualViewport.addEventListener('resize', seen.onViewport);
        return true;
        """

    private static let counted = """
        const seen = window.hourglassResizes;
        return { sent: seen.sent, made: seen.made, viewport: seen.viewport, width: innerWidth, height: innerHeight };
        """

    /// One resize on window and one on visualViewport. The listeners have run when dispatchEvent returns.
    private static let sendOneOfEach = """
        const seen = window.hourglassResizes;
        window.dispatchEvent(new Event('resize'));
        if (window.visualViewport) window.visualViewport.dispatchEvent(new Event('resize'));
        return { sent: seen.sent, made: seen.made, viewport: seen.viewport };
        """

    private static let stopCounting = """
        const seen = window.hourglassResizes;
        if (!seen) return false;
        window.removeEventListener('resize', seen.onWindow);
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', seen.onViewport);
        delete window.hourglassResizes;
        return true;
        """

    /// Runs a script that returns an object of numbers.
    @MainActor
    private func numbers(_ script: String, in webView: WKWebView) throws -> [String: Double] {
        let answer = try TestPage.run(script, in: webView, seconds: 30)
        return try XCTUnwrap(answer as? [String: Double], "\(answer)")
    }

    @MainActor
    private func look(in webView: WKWebView) throws -> [String: Double] {
        return try numbers(BridgeTests.boxes, in: webView)
    }

    /// Looks until the page shows these safe areas and its glass stands between the bars, in the same
    /// place twice: on its way there (1.2 s) it may pass through a fit. Gives the last look, right or not.
    @MainActor
    private func settled(in webView: WKWebView, top: Double, bottom: Double) throws -> [String: Double] {
        var last: [String: Double] = [:]
        for _ in 1...60 {
            let seen = try look(in: webView)
            let still = abs(seen["top", default: -1] - last["top", default: -9]) < 0.5
                && abs(seen["bottom", default: -1] - last["bottom", default: -9]) < 0.5
            last = seen
            if still && shows(seen, top: top, bottom: bottom) && fits(seen) { break }
            pause(0.5)
        }
        return last
    }

    /// Leaves the app as the other tests are to meet it, whatever became of the test, and holds that it is so.
    @MainActor
    private func putTheSafeAreasBack(_ shell: WebShell, top: Double, bottom: Double) {
        shell.additionalSafeAreaInsets = .zero
        do {
            let seen = try settled(in: shell.webView, top: top, bottom: bottom)
            XCTAssertTrue(shows(seen, top: top, bottom: bottom), "the page does not show the old safe areas again: " + words(seen))
            XCTAssertTrue(fits(seen), "the glass did not come back between the bars: " + words(seen))
        } catch {
            XCTFail("the page did not answer after the safe areas were put back: \(error)")
        }
    }

    private func shows(_ seen: [String: Double], top: Double, bottom: Double) -> Bool {
        return abs(seen["safeTop", default: -1] - top) < 1 && abs(seen["safeBottom", default: -1] - bottom) < 1
    }

    private func words(_ seen: [String: Double]) -> String {
        func number(_ key: String) -> String { return String(format: "%.1f", seen[key, default: -1]) }
        return "safe " + number("safeTop") + "/" + number("safeBottom")
            + ", room " + number("roomTop") + " to " + number("roomBottom")
            + ", glass " + number("top") + " to " + number("bottom")
    }

    private func size(_ counted: [String: Double]) -> String {
        return "window \(Int(counted["width", default: -1]))x\(Int(counted["height", default: -1]))"
    }

    private func count(_ key: String, _ before: [String: Double], _ after: [String: Double]) -> Int {
        return Int(after[key, default: 0] - before[key, default: 0])
    }

    /// Clear of both bars, and in the middle of the room: layout() in app.js leaves 6 px above the
    /// glass and 12 px under it, so its middle is up to 6 px above the room's.
    private func fits(_ seen: [String: Double]) -> Bool {
        guard let roomTop = seen["roomTop"], let roomBottom = seen["roomBottom"],
              let top = seen["top"], let bottom = seen["bottom"] else { return false }
        let off = (top + bottom) / 2 - (roomTop + roomBottom) / 2
        return bottom - top > 100 && top >= roomTop - 0.5 && bottom <= roomBottom + 0.5 && abs(off + 3) <= 3
    }

    /// The app's own screen, which SceneDelegate made.
    @MainActor
    private func appsShell() -> WebShell? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.flatMap { $0.windows }.compactMap { $0.rootViewController as? WebShell }.first
    }

    /// Asks again and again until there is an answer, or the time is up.
    @MainActor
    private func waitFor<Thing>(_ seconds: TimeInterval, _ find: () -> Thing?) -> Thing? {
        let end = Date().addingTimeInterval(seconds)
        while true {
            if let thing = find() { return thing }
            if Date() >= end { return nil }
            pause(0.25)
        }
    }

    /// Lets the app go on for a moment: an expectation that nothing fulfils, on a waiter of its own, which fails no test.
    @MainActor
    private func pause(_ seconds: TimeInterval) {
        _ = XCTWaiter().wait(for: [XCTestExpectation(description: "a moment")], timeout: seconds)
    }
}
