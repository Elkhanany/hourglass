import Foundation

/// What puts the notifications up and takes them back: the system (EndNotifications), or a test's stand-in.
@MainActor
protocol EndNotifying: AnyObject {
    /// Asks the person for permission, if nobody has been asked yet.
    func ask()
    /// Whether notifications may be put up now.
    func mayNotify(_ then: @escaping @MainActor @Sendable (Bool) -> Void)
    /// Hands them to the system in the place of those still waiting. `then` is told whether the end's was taken.
    func schedule(_ notices: [EndNotice], _ then: @escaping @MainActor @Sendable (Bool) -> Void)
    /// Takes back those still waiting. What has been shown stays.
    func withdraw()
    /// Takes back every one, waiting or shown; `keepingTheEnd`, all but the end's.
    func takeBack(keepingTheEnd: Bool)
}

/// The end of a glass while the app is away: local notifications (#95, bridge design 5.6). It keeps
/// the page's latest session, in memory. A glass that ran out while the app itself was ended needs no
/// word to the page: at a launch the page finds such a glass finished, and rings nothing.
@MainActor
final class EndSignal {
    private(set) var latest: GlassSession?
    /// Whether the page would ring its bowl, by its latest settings. Without any: as the app comes.
    private(set) var bowlIsHeard = true

    /// Called while the app is away and still runs, in the last moment before an end that a
    /// notification will signal: the page, if it runs too, must be told to keep silent (5.6). Also
    /// called for an end that has passed, if the app goes away again before it was active.
    var onEndNear: ((Int) -> Void)?

    /// ms before the end at which the page is told. The page refuses more than 2000.
    static let tellAhead = 1000
    /// ms: an end that has moved less than this has not moved.
    static let slack = 1000
    /// ms after the end in which its notification may still be on its way: the system counts from the
    /// moment it takes the request, so it is always a little later than the end.
    static let onItsWay = 1000

    private let notifier: any EndNotifying
    private let now: () -> Int
    private let later: (TimeInterval, @escaping @MainActor @Sendable () -> Void) -> Void

    private var isAway = false
    /// Goes up with every schedule and every return: an answer of the system to an older one is dropped.
    private var turn = 0
    /// The end the notifications were last worked out for, or nil where the session had none.
    private var plannedEnd: Int?
    /// The end a notification is up for.
    private var signalledEnd: Int?
    /// Whether the page was told of that end before its time.
    private var isTold = false

    init(notifier: any EndNotifying,
         now: @escaping () -> Int = { Int((Date().timeIntervalSince1970 * 1000).rounded()) },
         later: @escaping (TimeInterval, @escaping @MainActor @Sendable () -> Void) -> Void = { seconds, work in
             DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { MainActor.assumeIsolated { work() } }
         }) {
        self.notifier = notifier
        self.now = now
        self.later = later
    }

    func keep(_ session: GlassSession) {
        let before = latest
        latest = session
        if isAway {
            follow(session)
        } else if let before = before, before.state != .running, session.state == .running {
            // A glass has been started: the time to ask. One that runs in the first session after a
            // launch was started earlier, and nobody is asked at a launch: the next start asks.
            notifier.ask()
        }
    }

    /// The page's settings have changed, or are known: whether its bowl is heard by them. A page that goes
    /// away tells its last settings before it answers the shell, so they are here in time. Should they come
    /// later all the same, the notifications that still wait are made anew.
    func keep(bowlIsHeard: Bool) {
        guard bowlIsHeard != self.bowlIsHeard else { return }
        self.bowlIsHeard = bowlIsHeard
        if isAway && !isSettled && !notices().isEmpty { schedule({}) }
    }

    /// The app is away and the page has said its last word. `done` is called once the system has the notifications.
    /// It may go away a second time without having been active: opened, and locked at once. The page has
    /// run meanwhile and may have found an end that was signalled, so it is told of it here. Nothing
    /// else would tell it, for that end is forgotten with the new schedule. The same holds for an end a
    /// moment away of which the page has been told already: it keeps silent for it, so its
    /// notification must not be withdrawn by a new schedule that has nothing to put in its place.
    func wentAway(done: @escaping @MainActor @Sendable () -> Void) {
        isAway = true
        if let end = signalledEnd, end <= now() || isTold {
            onEndNear?(end)
            // (its notification may still be on its way: with nothing new to schedule, all is left as it is)
            if now() - end < EndSignal.onItsWay && notices().isEmpty {
                done()
                return
            }
        }
        schedule(done)
    }

    /// The app is active: at a launch, after a time away, and after an alert lay over it. Everything
    /// is taken back, also what an earlier run of the app left. Gives the end that was signalled
    /// meanwhile: one that had its notification, and whose time has passed.
    func cameBack() -> Int? {
        let end = signalledEnd
        let isPast = end.map { $0 <= now() } ?? false
        // The page has been told, or is told now, to keep silent for an end a moment away or a moment
        // past, whose notification may not have come yet: it must stay.
        let staysUp = end.map { isPast ? now() - $0 < EndSignal.onItsWay : isTold } ?? false
        isAway = false
        turn += 1
        plannedEnd = nil
        signalledEnd = nil
        isTold = false
        notifier.takeBack(keepingTheEnd: staysUp)
        return isPast || staysUp ? end : nil
    }

    /// The page may run on for some seconds, and its last word may come late or change: the
    /// notifications follow an end that has moved. Nothing is touched once the end is past, nor by
    /// the page's finding it (`done`), which may come while the notification is on its way.
    private func follow(_ session: GlassSession) {
        guard session.state != .done else { return }
        if isSettled { return }
        switch (plannedEnd, session.endsAt) {
        case (nil, nil):
            return
        case (let old?, let new?) where abs(new - old) <= EndSignal.slack:
            return
        default:
            schedule({})
        }
    }

    /// The end's notification is out, on its way, or the page keeps silent for it: it is not touched any more.
    private var isSettled: Bool {
        return signalledEnd.map { $0 <= now() || isTold } ?? false
    }

    private func notices() -> [EndNotice] {
        return EndSchedule.notices(for: latest, now: now(), bowlIsHeard: bowlIsHeard)
    }

    private func schedule(_ done: @escaping @MainActor @Sendable () -> Void) {
        turn += 1
        let mine = turn
        plannedEnd = latest?.endsAt
        signalledEnd = nil
        isTold = false
        let notices = self.notices()
        guard let end = notices.last?.at else {
            notifier.withdraw()
            done()
            return
        }
        notifier.mayNotify { [weak self] isAllowed in
            guard let self = self, self.turn == mine, isAllowed else {
                done()
                return
            }
            self.signalledEnd = end
            self.notifier.schedule(notices) { [weak self] isTaken in
                if let self = self, self.turn == mine, !isTaken { self.signalledEnd = nil }
                done()
            }
            self.watch(end, mine)
        }
    }

    /// If the app is still running as the end comes, so may the page be, and would ring too.
    private func watch(_ end: Int, _ mine: Int) {
        let wait = max(0, end - EndSignal.tellAhead - now())
        later(Double(wait) / 1000) { [weak self] in
            // (2000 less a little: the page's own limit)
            guard let self = self, self.turn == mine, self.signalledEnd == end, end - self.now() <= 1900 else { return }
            self.isTold = true
            self.onEndNear?(end)
        }
    }
}
