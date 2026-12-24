import XCTest

/// What the web view shows, as the accessibility tree has it at one moment. It is read in one go:
/// asking for the elements one by one is slow, and the page changes meanwhile.
struct PageSeen {
    struct Thing {
        let type: XCUIElement.ElementType
        let label: String
        let frame: CGRect
    }

    private(set) var things: [Thing] = []

    /// Reads the app's web view. With none on the screen, nothing is seen.
    @MainActor
    init(_ app: XCUIApplication) {
        if let web = try? app.webViews.firstMatch.snapshot() { read(web) }
    }

    @MainActor
    private mutating func read(_ element: any XCUIElementSnapshot) {
        if !element.label.isEmpty {
            things.append(Thing(type: element.elementType, label: element.label, frame: element.frame))
        }
        for child in element.children { read(child) }
    }

    /// Whether the words are on the page: in one label, or cut into words. (Up to iOS 26 each word
    /// of a page's text may be a static text of its own; on iOS 27 a line is one.) Capitals do not
    /// count: the web view gives a text as the style sheet draws it, and styles.css sets the state
    /// line in capitals, so "Tap the glass to begin" is seen as "05:00 .0 TAP THE GLASS TO BEGIN".
    func says(_ words: String) -> Bool {
        let sought = PageSeen.plain(words)
        return PageSeen.plain(text).contains(sought) || things.contains { PageSeen.plain($0.label).contains(sought) }
    }

    /// The first thing whose label begins so.
    func thing(_ beginning: String) -> Thing? {
        return things.first { $0.label.hasPrefix(beginning) }
    }

    /// The static texts, in the page's order.
    private var text: String {
        return things.filter { $0.type == .staticText }.map { $0.label }.joined(separator: " ")
    }

    /// For a failure message: everything that was read.
    var description: String {
        if things.isEmpty { return "nothing: no web view, or one with no labels" }
        let others = things.filter { $0.type != .staticText }.map { "\"" + $0.label + "\"" }
        return "static texts: \"" + text + "\"; other labels: " + others.joined(separator: ", ")
    }

    /// In small letters, with every run of spaces, breaks and hard spaces as one space.
    private static func plain(_ text: String) -> String {
        return text.components(separatedBy: .whitespacesAndNewlines).filter { !$0.isEmpty }.joined(separator: " ").lowercased()
    }
}
