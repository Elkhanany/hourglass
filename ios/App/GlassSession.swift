import Foundation

/// What the glass is doing, and when it will end: the page's `session` message (bridge design 4.1).
/// Each one is the whole truth as of its `at`. Times are ms since 1970, lengths are ms.
struct GlassSession: Equatable {
    enum State: String {
        case idle
        case running
        case paused
        case done
    }

    /// A phase of a sequence that is still to end.
    struct Phase: Equatable {
        enum Kind: String {
            case work
            case rest
            case long
        }

        let kind: Kind
        let round: Int
        let endsAt: Int
    }

    let at: Int
    let state: State
    let held: Bool
    let durationMs: Int
    let rounds: Int
    let remainingMs: Int
    /// The expected end, or nil: only a running glass that is not held has one.
    let endsAt: Int?
    let phases: [Phase]

    /// The message's fields, each of its type and form, or nil.
    init?(message: [String: Any]) {
        guard let at = Field.whole(message["at"]), at > 0,
              let state = (message["state"] as? String).flatMap({ State(rawValue: $0) }),
              let held = Field.flag(message["held"]),
              let durationMs = Field.whole(message["durationMs"]), durationMs > 0,
              let rounds = Field.whole(message["rounds"]), rounds >= 1,
              let remainingMs = Field.whole(message["remainingMs"]), remainingMs >= 0,
              let list = message["phases"] as? [Any], list.count <= 24 else { return nil }

        var endsAt: Int?
        if state == .running && !held {
            guard let end = Field.whole(message["endsAt"]), end > 0 else { return nil }
            endsAt = end
        } else {
            guard message["endsAt"] is NSNull else { return nil }
        }

        var phases: [Phase] = []
        for item in list {
            guard let entry = item as? [String: Any],
                  let kind = (entry["kind"] as? String).flatMap({ Phase.Kind(rawValue: $0) }),
                  let round = Field.whole(entry["round"]), round >= 1,
                  let end = Field.whole(entry["endsAt"]), end > 0 else { return nil }
            phases.append(Phase(kind: kind, round: round, endsAt: end))
        }

        self.at = at
        self.state = state
        self.held = held
        self.durationMs = durationMs
        self.rounds = rounds
        self.remainingMs = remainingMs
        self.endsAt = endsAt
        self.phases = phases
    }
}
