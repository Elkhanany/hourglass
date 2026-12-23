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

    // MARK: Helpers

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
