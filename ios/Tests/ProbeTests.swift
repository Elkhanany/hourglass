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
            probe("iOS " + UIDevice.current.systemVersion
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
            probe("Real sand: " + text(sand))
        } catch {
            probe("no answer: \(error)")
        }
    }

    /// When the safe areas reach a page as it loads, and what its glass does then. This is the app's
    /// page in a web view of its own, without the bridge: no script of the shell's has a part in it, and
    /// the page measures its glass again by itself. If a later web view gives the areas in time, or
    /// sends a "resize", it is seen here. The page the app shows has its line from BridgeTests.
    @MainActor
    func testProbeWhenTheSafeAreasCome() {
        let page = TestPage(startScript: """
            window.hourglassLayout = [];
            (function () {
              const began = performance.now();
              function look(when) {
                const safe = document.getElementById('safe');
                if (!safe) return;
                const pad = getComputedStyle(safe);
                const box = function (s) { return document.querySelector(s).getBoundingClientRect(); };
                hourglassLayout.push(when + ' at ' + Math.round(performance.now() - began) + ' ms: safe '
                  + parseFloat(pad.paddingTop) + '/' + parseFloat(pad.paddingBottom) + ', window ' + innerWidth + 'x' + innerHeight
                  + ', bar to ' + box('#hud-top').bottom.toFixed(1)
                  + ', glass ' + box('#zoom').top.toFixed(1) + ' to ' + box('#zoom').bottom.toFixed(1)
                  + ', panel from ' + box('#hud-bottom .panel').top.toFixed(1));
              }
              addEventListener('DOMContentLoaded', function () { look('ready'); });   // (app.js is deferred: it has run)
              addEventListener('load', function () {
                look('load');
                requestAnimationFrame(function () { requestAnimationFrame(function () { look('second frame'); }); });
                [500, 5000].forEach(function (ms) { setTimeout(function () { look('later'); }, ms); });
              });
              addEventListener('resize', function () { look('resize'); });
            })();
            """)
        defer { page.close() }
        do {
            try page.load(seconds: 120)
            let seen = try page.run("""
                await new Promise(function (resolve) { setTimeout(resolve, 6000); });
                return hourglassLayout.join(' | ');
                """, seconds: 60)
            let safe = page.webView.safeAreaInsets
            probe("layout, the page as it loads: the view's safe areas \(safe.top)/\(safe.bottom) | " + text(seen))
        } catch {
            probe("layout, the page as it loads: no answer: \(error)")
        }
    }

    private func text(_ value: Any?) -> String {
        if let flag = value as? Bool { return flag ? "yes" : "no" }
        return value as? String ?? "not told"
    }
}
