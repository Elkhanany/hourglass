import XCTest
@testable import Hourglass

/// The page in a real web view, on the app's own origin (#86): what a wrong content type or a wrong
/// answer would break without a word.
final class PageTests: XCTestCase {
    @MainActor
    func testThePageStartsInASecureContext() throws {
        let page = TestPage()
        defer { page.close() }
        try page.load(seconds: 120)
        let answer = try page.run("""
            const note = document.getElementById('updating');
            return {
              address: location.href,
              secure: window.isSecureContext,
              started: !!window.Hourglass,
              note: note ? note.textContent : ''
            };
            """, seconds: 60)
        let seen = try XCTUnwrap(answer as? [String: Any], "\(answer)")
        XCTAssertEqual(seen["address"] as? String, "app://hourglass/")
        XCTAssertEqual(seen["secure"] as? Bool, true, "not a secure context: the page has no WebGPU there")
        XCTAssertEqual(seen["started"] as? Bool, true, "app.js did not start")
        XCTAssertEqual(seen["note"] as? String, "", "the page says that it could not start")
    }

    /// The import needs no WebGPU: the engine's modules only define things as they load. boot.mjs
    /// then hands the engine to the page, which finds no graphics chip and keeps the classic sand.
    @MainActor
    func testTheEnginesModulesLoad() throws {
        let page = TestPage()
        defer { page.close() }
        try page.load(seconds: 120)

        let module = try fetch("./realsand/boot.mjs", in: page)
        XCTAssertEqual(module["ok"] as? Bool, true, "boot.mjs: \(module)")
        XCTAssertEqual(module["type"] as? String, "text/javascript", "boot.mjs: \(module)")

        // (from a module script of the page's own, so that the address is read as the page reads it)
        let outcome = try page.run("""
            return await new Promise(function (resolve) {
              window.hourglassImported = resolve;
              setTimeout(function () { resolve('no answer after 60 s'); }, 60000);
              const script = document.createElement('script');
              script.type = 'module';
              script.textContent = "import('./realsand/boot.mjs').then(" +
                "function () { window.hourglassImported('imported'); }, " +
                "function (error) { window.hourglassImported('refused: ' + error); });";
              document.head.appendChild(script);
            });
            """, seconds: 90)
        XCTAssertEqual(outcome as? String, "imported")
    }

    @MainActor
    func testAShaderCanBeFetched() throws {
        let page = TestPage()
        defer { page.close() }
        try page.load(seconds: 120)
        let shader = try fetch("./realsand/shaders/prepare.wgsl", in: page)
        XCTAssertEqual(shader["ok"] as? Bool, true, "\(shader)")   // (what realsand/solver.mjs asks)
        XCTAssertEqual(shader["status"] as? Int, 200, "\(shader)")
        XCTAssertGreaterThan(shader["length"] as? Int ?? 0, 0, "\(shader)")

        let missing = try fetch("./realsand/shaders/no-such-shader.wgsl", in: page)
        XCTAssertEqual(missing["ok"] as? Bool, false, "\(missing)")
        XCTAssertEqual(missing["status"] as? Int, 404, "\(missing)")
    }

    @MainActor
    private func fetch(_ path: String, in page: TestPage) throws -> [String: Any] {
        let answer = try page.run("""
            const answer = await fetch(path);
            const text = await answer.text();
            return { ok: answer.ok, status: answer.status, type: answer.headers.get('Content-Type') || '', length: text.length };
            """, arguments: ["path": path], seconds: 60)
        return try XCTUnwrap(answer as? [String: Any], "\(path): \(answer)")
    }
}
