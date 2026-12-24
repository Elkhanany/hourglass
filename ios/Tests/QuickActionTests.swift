import UIKit
import WebKit
import XCTest
@testable import Hourglass

/// The Home Screen quick actions (#99): the glass an item names, by itself, and what the page makes of it.
final class QuickActionTests: XCTestCase {
    // MARK: By itself

    func testATypeNamesItsGlass() {
        XCTAssertEqual(QuickAction.durationMs(ofType: "glass.300"), 300_000)
        XCTAssertEqual(QuickAction.durationMs(ofType: "glass.900"), 900_000)
        XCTAssertEqual(QuickAction.durationMs(ofType: "glass.1800"), 1_800_000)
        XCTAssertEqual(QuickAction.seconds.count, 3)
    }

    func testAnyOtherTypeIsIgnored() {
        for type in ["", "glass", "glass.", "glass.600", "glass.0300", "glass.300 ", "Glass.300", "300", "glass.-300"] {
            XCTAssertNil(QuickAction.durationMs(ofType: type), "\"" + type + "\"")
        }
    }

    /// The address is of the page's own origin, and the page is what is served for it.
    func testTheAddressIsThePageWithTheSeconds() {
        XCTAssertEqual(QuickAction.address(durationMs: 300_000).absoluteString, "app://hourglass/?t=300")
        XCTAssertEqual(QuickAction.address(durationMs: 1_800_000).absoluteString, "app://hourglass/?t=1800")
        for seconds in QuickAction.seconds.values {
            let address = QuickAction.address(durationMs: seconds * 1000)
            XCTAssertEqual(Origin.destination(of: address), .page, address.absoluteString)
            XCTAssertEqual(WebFiles.file(for: address), WebFiles.File(path: "index.html", contentType: "text/html"), address.absoluteString)
        }
    }

    // MARK: In the built app

    /// The items the system reads, as the build wrote them, and the scene's answer to them.
    @MainActor
    func testTheBuiltAppHasTheThreeItems() throws {
        let entry = Bundle.main.object(forInfoDictionaryKey: "UIApplicationShortcutItems")
        let items = try XCTUnwrap(entry as? [[String: Any]], "\(String(describing: entry))")
        XCTAssertEqual(items.map { $0["UIApplicationShortcutItemTitle"] as? String ?? "" }, ["5 minutes", "15 minutes", "30 minutes"])
        let types = items.map { $0["UIApplicationShortcutItemType"] as? String ?? "" }
        XCTAssertEqual(types.map { QuickAction.durationMs(ofType: $0) ?? 0 }, [300_000, 900_000, 1_800_000])
        for item in items {
            let symbol = item["UIApplicationShortcutItemIconSymbolName"] as? String ?? ""
            XCTAssertNotNil(UIImage(systemName: symbol), "there is no symbol \"" + symbol + "\"")
        }
        // (a near miss of the name would compile, and never be called)
        XCTAssertTrue(SceneDelegate.instancesRespond(to: NSSelectorFromString("windowScene:performActionForShortcutItem:completionHandler:")))
    }

    /// A launch from an item: the page comes up with that glass chosen, waiting, and the address is plain again.
    @MainActor
    func testAPageLoadedForAnItemHasItsGlass() throws {
        let page = TestPage()
        defer { page.close() }
        try page.load(QuickAction.address(durationMs: 900_000), seconds: 120)
        let answer = try page.run(QuickActionTests.look, seconds: 60)
        let seen = try XCTUnwrap(answer as? [String: Any], "\(answer)")
        XCTAssertEqual(seen["durationMs"] as? Int, 900_000, "\(seen)")
        XCTAssertEqual(seen["state"] as? String, "idle", "\(seen)")
        XCTAssertTrue((seen["chosen"] as? String ?? "").hasPrefix("15"), "\(seen)")
        XCTAssertEqual(seen["address"] as? String, "app://hourglass/", "\(seen)")
    }

    /// The app's own page: told while it runs, it is not loaded again; where it cannot be told, it is
    /// loaded with the glass in its address. The glass it had is put back at the end.
    @MainActor
    func testTheAppsPageTakesAQuickAction() throws {
        let shell = try XCTUnwrap(appsShell(), "the app shows no WebShell")
        let before = try XCTUnwrap(waitFor(150, in: shell) { ($0["durationMs"] as? Int ?? 0) > 0 }, "the page has not started after 150 s")
        let durationMs = try XCTUnwrap(before["durationMs"] as? Int)
        defer {
            shell.quickAction(durationMs: durationMs)
            _ = waitFor(60, in: shell) { $0["durationMs"] as? Int == durationMs }
        }

        _ = try TestPage.run("window.hourglassStayed = true; return true;", in: shell.webView, seconds: 30)
        shell.quickAction(durationMs: 900_000)
        let told = try XCTUnwrap(waitFor(60, in: shell) { $0["durationMs"] as? Int == 900_000 }, "the running page did not take the glass")
        XCTAssertEqual(told["state"] as? String, "idle", "\(told)")
        XCTAssertEqual(told["stayed"] as? Bool, true, "the running page was loaded again: \(told)")

        // As a page that has not started: its functions are not there.
        _ = try TestPage.run("window.Hourglass.shell = null; return true;", in: shell.webView, seconds: 30)
        shell.quickAction(durationMs: 1_800_000)
        let loaded = try XCTUnwrap(waitFor(150, in: shell) { $0["durationMs"] as? Int == 1_800_000 }, "the page was not loaded with the glass")
        XCTAssertEqual(loaded["state"] as? String, "idle", "\(loaded)")
        XCTAssertEqual(loaded["stayed"] as? Bool, false, "the page was not loaded again: \(loaded)")
        XCTAssertEqual(loaded["address"] as? String, "app://hourglass/", "\(loaded)")
    }

    // MARK: Helpers

    /// The page's glass: 0 ms for a page that has not started.
    private static let look = """
        const page = window.Hourglass, pill = document.querySelector('.pill[aria-checked="true"]');
        return {
          durationMs: page ? page.timer.durationMs : 0,
          state: page ? page.timer.state : '',
          chosen: pill ? pill.textContent.trim() : '',
          address: location.href,
          stayed: window.hourglassStayed === true
        };
        """

    /// Looks at the app's page until it shows what is waited for, or the time is up. (A look while the
    /// page is being loaded may fail: the next one is asked.)
    @MainActor
    private func waitFor(_ seconds: TimeInterval, in shell: WebShell, _ right: ([String: Any]) -> Bool) -> [String: Any]? {
        let end = Date().addingTimeInterval(seconds)
        while Date() < end {
            let answer = try? TestPage.run(QuickActionTests.look, in: shell.webView, seconds: 30)
            if let seen = answer as? [String: Any], right(seen) { return seen }
            _ = XCTWaiter().wait(for: [XCTestExpectation(description: "a moment")], timeout: 0.25)
        }
        return nil
    }

    /// The app's own screen, which SceneDelegate made.
    @MainActor
    private func appsShell() -> WebShell? {
        let scenes = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }
        return scenes.flatMap { $0.windows }.compactMap { $0.rootViewController as? WebShell }.first
    }
}
