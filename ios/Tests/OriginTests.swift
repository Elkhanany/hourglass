import XCTest
@testable import Hourglass

final class OriginTests: XCTestCase {
    func testTheOriginIsTheOneForGood() {
        XCTAssertEqual(Origin.address, "app://hourglass/")
        XCTAssertEqual(Origin.scheme, "app")
        XCTAssertEqual(Origin.host, "hourglass")
    }

    func testModulesAndShadersHaveTheirContentTypes() {
        XCTAssertEqual(WebFiles.contentTypes["mjs"], "text/javascript")
        XCTAssertEqual(WebFiles.contentTypes["wgsl"], "text/plain")
    }
}
