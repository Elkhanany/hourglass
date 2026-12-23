import XCTest

extension XCTestCase {
    /// A line for a reader, in the job's log after HOURGLASS-PROBE, and beside the test in the result bundle.
    func probe(_ words: String) {
        let line = "HOURGLASS-PROBE " + words
        print(line)
        fflush(nil)   // (a line still in a buffer is lost if the app is ended)
        let attachment = XCTAttachment(string: line)
        attachment.name = "probe"
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
