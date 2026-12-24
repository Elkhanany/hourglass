import Foundation

/// What is played for a pattern the page asks for (#97; bridge design 4.2). Plain values, no Apple
/// framework: the taps themselves are played by Haptics.
///
/// A pattern is lengths in ms, on, off, on, ... An iPhone's taps have no length, so each length "on"
/// becomes one tap of a strength, and the lengths and pauses before it say when it comes.
enum HapticPattern {
    enum Kind: String, CaseIterable {
        case light
        case medium
        case heavy
        /// The system's own "it is done", for the end of a glass: a few taps, played as one.
        case success
    }

    struct Beat: Equatable {
        /// ms from the pattern's start.
        let at: Int
        let kind: Kind
    }

    /// The end of a glass. The page sends it with that end's time, and `isEnd` says so by itself.
    static let endOfGlass = [16, 110, 16, 110, 42]

    /// The longest "on", in ms, that is a light tap, and the longest that is a medium one. The page
    /// sends 4 to 12 for what a finger touches, 14 to 22 for a glass that turns or lands, 30 for a refusal.
    static let longestLight = 12
    static let longestMedium = 22

    /// No more taps than this in one pattern: a message holds five lengths at most, so three "on".
    static let mostBeats = 3
    /// ms: a tap that would come later than this is left out. (The page's own patterns are over by 252.)
    static let latest = 1000

    /// The taps of a pattern, in order. An empty pattern has none, and neither has a length of 0; two
    /// lengths "on" with a pause of 0 between them are one; a pause at the end is nothing.
    static func beats(_ pattern: [Int], isEnd: Bool) -> [Beat] {
        if isEnd || pattern == endOfGlass { return [Beat(at: 0, kind: .success)] }
        var beats: [Beat] = []
        var time = 0       // where the pattern has got to
        var start = 0      // where the "on" that is being added up began
        var length = 0     // how long it is so far
        for (index, value) in pattern.enumerated() {
            let step = min(max(value, 0), latest + 1)   // (a length that is far too long must not overflow the sums)
            if index % 2 == 0 {
                if length == 0 { start = time }
                length += step
            } else if step > 0 {
                if length > 0 { beats.append(Beat(at: start, kind: kind(of: length))) }
                length = 0
            }
            time += step
            if time > latest || beats.count == mostBeats { break }
        }
        if length > 0 && start <= latest && beats.count < mostBeats {
            beats.append(Beat(at: start, kind: kind(of: length)))
        }
        return beats
    }

    /// How strong a tap a length is: the longer, the heavier.
    private static func kind(of length: Int) -> Kind {
        if length <= longestLight { return .light }
        return length <= longestMedium ? .medium : .heavy
    }

    /// Two times this close, in ms, are the same end of a glass, as the page has it (bridge design 5.5).
    static let endSlack = 2000

    /// Whether an end of the page's is the one the shell has signalled itself.
    static func isSameEnd(_ endAt: Int, _ signalled: Int) -> Bool {
        return abs(endAt - signalled) <= endSlack
    }
}
