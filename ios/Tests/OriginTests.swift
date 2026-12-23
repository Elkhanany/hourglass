import XCTest
@testable import Hourglass

final class OriginTests: XCTestCase {
    func testTheOriginIsTheOneForGood() {
        XCTAssertEqual(Origin.address, "app://hourglass/")
        XCTAssertEqual(Origin.scheme, "app")
        XCTAssertEqual(Origin.host, "hourglass")
    }

    // MARK: Where an address may go (#92)

    func testThePagesOwnOriginIsLoaded() throws {
        for text in ["app://hourglass/", "app://hourglass", "app://hourglass/index.html", "app://hourglass/?t=60",
                     "app://hourglass/realsand/boot.mjs", "APP://Hourglass/"] {
            XCTAssertEqual(Origin.destination(of: try address(text)), .page, text)
        }
    }

    func testALinkOutGoesToTheSystem() throws {
        for text in ["https://example.org/", "HTTPS://example.org/", "https://hourglass/", "mailto:someone@example.org"] {
            XCTAssertEqual(Origin.destination(of: try address(text)), .system, text)
        }
    }

    func testAnyOtherAddressGoesNowhere() throws {
        for text in ["http://example.org/", "http://hourglass/", "file:///etc/hosts", "javascript:alert(1)",
                     "data:text/html,words", "about:blank", "tel:123", "app://other/", "app://hourglass.example.org/",
                     "app://hourglass:8080/", "other://hourglass/", "index.html"] {
            XCTAssertEqual(Origin.destination(of: try address(text)), .nowhere, text)
        }
    }

    func testModulesAndShadersHaveTheirContentTypes() {
        XCTAssertEqual(WebFiles.contentTypes["mjs"], "text/javascript")
        XCTAssertEqual(WebFiles.contentTypes["wgsl"], "text/plain")
    }

    private func address(_ text: String) throws -> URL {
        return try XCTUnwrap(URL(string: text), text)
    }
}
