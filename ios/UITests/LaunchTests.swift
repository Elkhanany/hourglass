import XCTest

final class LaunchTests: XCTestCase {
    @MainActor
    func testTheAppLaunches() {
        let app = XCUIApplication()
        app.launch()
        XCTAssertTrue(app.wait(for: .runningForeground, timeout: 60))
        // The scheme takes no pictures by itself, so the test keeps its own, also when it passes.
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = "launched"
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
