import Foundation

/// The haptics the page asks for (bridge design 4.2). Each is accepted and dropped until #97 plays it.
final class Haptics {
    /// `pattern` is ms on, off, on, ...; `endAt` is there only for the end of a glass: that end's time.
    func play(pattern: [Int], endAt: Int?) {
    }
}
