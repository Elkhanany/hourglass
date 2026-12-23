import UIKit
import XCTest
@testable import Hourglass

/// What this simulator's web view can do, written into the job's log on a line that begins with
/// HOURGLASS-PROBE (#86). It fails for nothing: the answers are for docs/testing.md.
final class ProbeTests: XCTestCase {
    @MainActor
    func testProbe() {
        let page = TestPage()
        defer { page.close() }
        do {
            try page.load(seconds: 120)
            let seen = try page.run("""
                const seen = { gpu: 'gpu' in navigator, adapter: 'not asked', secure: window.isSecureContext,
                               storage: 'not written', browser: navigator.userAgent };
                if (seen.gpu) {
                  try {
                    const late = new Promise(function (resolve) { setTimeout(function () { resolve('late'); }, 20000); });
                    const adapter = await Promise.race([navigator.gpu.requestAdapter(), late]);
                    if (adapter === 'late') seen.adapter = 'no answer after 20 s';
                    else if (!adapter) seen.adapter = 'null';
                    else {
                      const info = adapter.info || {};
                      seen.adapter = 'found ' + [info.vendor, info.architecture, info.device, info.description].filter(Boolean).join(' ');
                    }
                  } catch (error) { seen.adapter = 'threw ' + error; }
                }
                try {
                  localStorage.setItem('hourglass.probe', 'kept');
                  if (localStorage.getItem('hourglass.probe') === 'kept') seen.storage = 'written';
                  localStorage.removeItem('hourglass.probe');
                } catch (error) { seen.storage = 'threw ' + error; }
                return seen;
                """, seconds: 60) as? [String: Any] ?? [:]
            log("iOS " + UIDevice.current.systemVersion
                + " | gpu in navigator: " + text(seen["gpu"])
                + " | requestAdapter: " + text(seen["adapter"])
                + " | isSecureContext: " + text(seen["secure"])
                + " | localStorage: " + text(seen["storage"])
                + " | user agent: " + text(seen["browser"]))

            // The sand the page settles on: Real sand has a while to start, or to be given up.
            let sand = try page.run("""
                for (let i = 0; i < 40; i++) {
                  const report = JSON.parse(window.Hourglass.realSandReport());
                  if (report.state !== 'starting') return report.state + (report.why ? ' (' + report.why + ')' : '');
                  await new Promise(function (resolve) { setTimeout(resolve, 500); });
                }
                return 'still starting after 20 s';
                """, seconds: 60)
            log("Real sand: " + text(sand))
        } catch {
            log("no answer: \(error)")
        }
    }

    private func text(_ value: Any?) -> String {
        if let flag = value as? Bool { return flag ? "yes" : "no" }
        return value as? String ?? "not told"
    }

    /// To the job's log, and beside the test in the result bundle.
    private func log(_ words: String) {
        let line = "HOURGLASS-PROBE " + words
        print(line)
        fflush(nil)   // (a line still in a buffer is lost if the app is ended)
        let attachment = XCTAttachment(string: line)
        attachment.name = "probe"
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
