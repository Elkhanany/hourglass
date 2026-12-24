import Foundation

/// One notification to schedule: what happens in the glass, when, and what is said and heard then.
struct EndNotice: Equatable {
    enum Kind: Equatable {
        /// The glass runs out: a plain one, or the last phase of a sequence.
        case end
        /// An earlier phase of a sequence runs out: which kind it was.
        case phase(GlassSession.Phase.Kind)
    }

    let kind: Kind
    /// When, in ms since 1970: the page's own time for it.
    let at: Int
    let title: String
    let body: String
    /// The sound's file name in the app's bundle, or nil: it is shown without a sound.
    let sound: String?
}

/// From the page's last session to the notifications for the time the app is away (bridge design
/// 5.6): plain functions, with nothing of the system in them.
enum EndSchedule {
    /// The most notifications there are at one time.
    static let most = 24
    /// ms: what comes sooner than this is not scheduled. It would be past before the system has it.
    static let nearest = 1000

    static let endSound = "bowl.wav"
    static let phaseSound = "bowl-soft.wav"

    /// The notifications for a glass as it was last told, in time order: one for each earlier phase
    /// end of a sequence, then one for the end. None for a glass that is not running or is held (its
    /// end is not known), and none for an end that is past or too near. With more than 24, the end is
    /// kept, for it is what the glass was set for, and before it the soonest phase ends: whoever stays
    /// away through 23 of them has heard how it goes. Where the page would ring no bowl (BowlSettings), they
    /// have no sound; they are the same otherwise.
    static func notices(for session: GlassSession?, now: Int, bowlIsHeard: Bool) -> [EndNotice] {
        guard let session = session, session.state == .running, !session.held,
              let end = session.endsAt, end - now >= nearest else { return [] }

        let phases = session.phases.sorted { $0.endsAt < $1.endsAt }
        var notices: [EndNotice] = []
        for (index, phase) in phases.enumerated() {
            // (the last phase ends with the glass: that is the end's own notification)
            guard phase.endsAt < end, phase.endsAt - now >= nearest, notices.count < most - 1 else { continue }
            let next = index + 1 < phases.count ? phases[index + 1] : nil
            notices.append(EndNotice(kind: .phase(phase.kind), at: phase.endsAt, title: title(phase.kind),
                                     body: next.map { name($0, of: session.rounds) } ?? "",
                                     sound: bowlIsHeard ? phaseSound : nil))
        }
        notices.append(EndNotice(kind: .end, at: end, title: "Time is up", body: "The glass has run out.",
                                 sound: bowlIsHeard ? endSound : nil))
        return notices
    }

    /// What has ended.
    private static func title(_ kind: GlassSession.Phase.Kind) -> String {
        switch kind {
        case .work: return "Work is over"
        case .rest: return "Rest is over"
        case .long: return "Long break is over"   // (never sent today: the long break is the last phase)
        }
    }

    /// What begins, in the words of the page's own state line (phaseName() in app.js): "Rest · 1 of 4".
    private static func name(_ phase: GlassSession.Phase, of rounds: Int) -> String {
        if phase.kind == .long { return "Long break" }
        let word = phase.kind == .work ? "Work" : "Rest"
        return rounds > 1 ? word + " · \(phase.round) of \(rounds)" : word
    }
}
