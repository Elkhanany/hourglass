import XCTest
@testable import Hourglass

/// Going away and coming back with a glass that runs (docs/design/bridge.md 5.5 and 5.6), with a
/// stand-in for the system and a clock of the test's own: no notification is made, nobody is asked.
final class EndSignalTests: XCTestCase {
    /// The system: it answers at once, or when the test says so.
    @MainActor
    private final class System: EndNotifying {
        var isAllowed = true
        var takesTheEnd = true
        var holdsItsAnswer = false
        private(set) var asked = 0
        private(set) var waiting: [EndNotice] = []
        private(set) var takenBack: [String] = []
        private var answers: [@MainActor @Sendable () -> Void] = []

        func ask() { asked += 1 }

        func mayNotify(_ then: @escaping @MainActor @Sendable (Bool) -> Void) {
            let allowed = isAllowed
            if holdsItsAnswer { answers.append({ then(allowed) }) } else { then(allowed) }
        }

        func schedule(_ notices: [EndNotice], _ then: @escaping @MainActor @Sendable (Bool) -> Void) {
            waiting = notices
            then(takesTheEnd)
        }

        func withdraw() { waiting = [] }

        func takeBack(keepingTheEnd: Bool) {
            takenBack.append(keepingTheEnd ? "all but the end" : "all")
            waiting = keepingTheEnd ? waiting.filter { $0.kind == .end } : []
        }

        func answer() {
            let held = answers
            answers = []
            held.forEach { $0() }
        }
    }

    /// The test's clock, the work put off, and what was done.
    @MainActor
    private final class World {
        let start = 1_798_024_412_000
        var now = 1_798_024_412_000
        var putOff: [(at: Int, work: @MainActor @Sendable () -> Void)] = []
        var done = 0
        var told: [Int] = []

        /// Lets the time pass, with the app still running.
        func pass(_ ms: Int) {
            now += ms
            let due = putOff.filter { $0.at <= now }
            putOff.removeAll { $0.at <= now }
            due.forEach { $0.work() }
        }
    }

    @MainActor
    private func make() -> (EndSignal, System, World) {
        let system = System(), world = World()
        let signal = EndSignal(notifier: system, now: { world.now }, later: { seconds, work in
            world.putOff.append((at: world.now + Int((seconds * 1000).rounded()), work: work))
        })
        signal.onEndNear = { world.told.append($0) }
        return (signal, system, world)
    }

    private func session(_ state: String, endsAt: Int? = nil, held: Bool = false) throws -> GlassSession {
        let end: Any = endsAt.map { $0 as Any } ?? NSNull()
        let message: [String: Any] = ["at": 1_798_024_412_000, "state": state, "held": held, "durationMs": 300_000, "rounds": 1,
                                      "remainingMs": 1000, "endsAt": end, "phases": [Any]()]
        return try XCTUnwrap(GlassSession(message: message))
    }

    // MARK: Permission

    @MainActor
    func testPermissionIsAskedAsAGlassStartsAndNotAtALaunch() throws {
        let (signal, system, world) = make()
        signal.keep(try session("running", endsAt: world.start + 60_000))
        XCTAssertEqual(system.asked, 0, "a glass that already ran at the launch")
        signal.keep(try session("running", endsAt: world.start + 90_000))
        XCTAssertEqual(system.asked, 0, "its end moved, nothing more")
        signal.keep(try session("paused"))
        signal.keep(try session("running", endsAt: world.start + 99_000))
        XCTAssertEqual(system.asked, 1, "Start")

        let (other, fresh, _) = make()
        other.keep(try session("idle"))
        XCTAssertEqual(fresh.asked, 0, "a glass that waits at the launch")
        other.keep(try session("running", endsAt: world.start + 60_000))
        XCTAssertEqual(fresh.asked, 1, "the first Start")
    }

    @MainActor
    func testWithoutPermissionNothingIsScheduledNorSignalled() throws {
        let (signal, system, world) = make()
        system.isAllowed = false
        signal.keep(try session("running", endsAt: world.start + 60_000))
        signal.wentAway { world.done += 1 }
        XCTAssertEqual(system.waiting, [])
        XCTAssertEqual(world.done, 1, "the app's time in the background must be given back")
        world.pass(90_000)
        XCTAssertNil(signal.cameBack())
        XCTAssertEqual(world.told, [])
    }

    // MARK: Away and back

    @MainActor
    func testBackAfterTheEndTheEndWasSignalled() throws {
        let (signal, system, world) = make()
        let end = world.start + 60_000
        signal.keep(try session("running", endsAt: end))
        XCTAssertEqual(system.waiting, [], "nothing is scheduled while the app is on the screen")
        signal.wentAway { world.done += 1 }
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
        XCTAssertEqual(world.done, 1)
        world.now = end + 5000   // (the app was stopped: no work was done meanwhile)
        XCTAssertEqual(signal.cameBack(), end)
        XCTAssertEqual(system.takenBack, ["all"])
        XCTAssertNil(signal.cameBack(), "told once")
    }

    @MainActor
    func testBackBeforeTheEndNothingWasSignalledAndNothingIsLeft() throws {
        let (signal, system, world) = make()
        signal.keep(try session("running", endsAt: world.start + 60_000))
        signal.wentAway {}
        world.pass(30_000)
        XCTAssertNil(signal.cameBack())
        XCTAssertEqual(system.waiting, [])
        world.pass(60_000)
        XCTAssertEqual(world.told, [], "the page must ring this end itself")
    }

    @MainActor
    func testAGlassWithNoEndSchedulesNothing() throws {
        for read in [try session("paused"), try session("idle"), try session("done"), try session("running", held: true)] {
            let (signal, system, world) = make()
            signal.keep(read)
            signal.wentAway { world.done += 1 }
            XCTAssertEqual(system.waiting, [], read.state.rawValue)
            XCTAssertEqual(world.done, 1, read.state.rawValue)
            XCTAssertNil(signal.cameBack(), read.state.rawValue)
        }
    }

    /// The system answers after the person is back: too late to schedule anything.
    @MainActor
    func testAnAnswerThatComesAfterTheReturnIsDropped() throws {
        let (signal, system, world) = make()
        system.holdsItsAnswer = true
        signal.keep(try session("running", endsAt: world.start + 60_000))
        signal.wentAway { world.done += 1 }
        XCTAssertEqual(world.done, 0, "the app must be kept running until the system has them")
        XCTAssertNil(signal.cameBack())
        system.answer()
        XCTAssertEqual(system.waiting, [])
        XCTAssertEqual(world.done, 1)
    }

    @MainActor
    func testAnEndTheSystemDidNotTakeIsNotSignalled() throws {
        let (signal, system, world) = make()
        system.takesTheEnd = false
        signal.keep(try session("running", endsAt: world.start + 60_000))
        signal.wentAway {}
        world.pass(60_000)
        XCTAssertNil(signal.cameBack())
        XCTAssertEqual(world.told, [])
    }

    // MARK: The page's last word comes late, or the page runs on

    @MainActor
    func testTheNotificationsFollowAnEndThatMoves() throws {
        let (signal, system, world) = make()
        signal.keep(try session("running", held: true))
        signal.wentAway {}
        XCTAssertEqual(system.waiting, [])
        signal.keep(try session("running", endsAt: world.start + 60_000))
        XCTAssertEqual(system.waiting.map { $0.at }, [world.start + 60_000])
        signal.keep(try session("running", endsAt: world.start + 60_300))
        XCTAssertEqual(system.waiting.map { $0.at }, [world.start + 60_000], "the same end")
        signal.keep(try session("running", endsAt: world.start + 80_000))
        XCTAssertEqual(system.waiting.map { $0.at }, [world.start + 80_000])
        signal.keep(try session("paused"))
        XCTAssertEqual(system.waiting, [])
        XCTAssertEqual(system.asked, 0, "nobody is asked while the app is away")
    }

    /// A page that runs on finds the end itself. It is told to keep silent just before, and its
    /// `done` leaves the notification alone.
    @MainActor
    func testAPageThatRunsOnIsToldJustBeforeTheEnd() throws {
        let (signal, system, world) = make()
        let end = world.start + 5000
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.pass(3000)
        XCTAssertEqual(world.told, [], "the page refuses an end more than 2 s ahead")
        world.pass(1000)
        XCTAssertEqual(world.told, [end])
        world.pass(1000)
        signal.keep(try session("done"))
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
        XCTAssertEqual(signal.cameBack(), end)
    }

    /// The page's word that the glass is done may be here a moment before the notification is out.
    @MainActor
    func testAGlassFoundDoneLeavesItsNotificationAlone() throws {
        let (signal, system, world) = make()
        let end = world.start + 5000
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.now = end - 20
        signal.keep(try session("done"))
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
    }

    /// Back in the last second: the page has been told to keep silent, so the notification must sound.
    @MainActor
    func testBackInTheLastMomentTheNotificationStays() throws {
        let (signal, system, world) = make()
        let end = world.start + 5000
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.pass(4500)
        XCTAssertEqual(world.told, [end])
        XCTAssertEqual(signal.cameBack(), end)
        XCTAssertEqual(system.takenBack, ["all but the end"])
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
    }

    /// Back at the end or a moment after it, the notification may still be on its way: the page is told
    /// to keep silent, so it must stay, whether the page was told before the end or not. Later it has
    /// come, and goes with the others.
    @MainActor
    func testBackAsTheEndComesTheNotificationStays() throws {
        for (late, isTold, staysUp) in [(0, false, true), (100, false, true), (999, false, true), (1000, false, false), (5000, false, false),
                                        (0, true, true), (100, true, true), (5000, true, false)] {
            let (signal, system, world) = make()
            let end = world.start + 60_000, words = "back \(late) ms after the end, " + (isTold ? "told" : "not told") + " before it"
            signal.keep(try session("running", endsAt: end))
            signal.wentAway {}
            if isTold { world.pass(59_000) }   // (else the app was stopped, and no work was done meanwhile)
            XCTAssertEqual(world.told, isTold ? [end] : [], words)
            world.now = end + late
            XCTAssertEqual(signal.cameBack(), end, words)
            XCTAssertEqual(system.takenBack, [staysUp ? "all but the end" : "all"], words)
            XCTAssertEqual(system.waiting.map { $0.at }, staysUp ? [end] : [], words)
        }
    }

    /// Away twice with no return between, and the end in between: the page ran for a moment and may have
    /// found that end, so it must be told, and before anything new is scheduled.
    @MainActor
    func testAwayTwiceThePageIsToldOfTheEndInBetween() throws {
        let (signal, system, world) = make()
        let end = world.start + 60_000, next = world.start + 200_000
        var waitedThen: [Int] = []
        signal.onEndNear = { at in
            world.told.append(at)
            waitedThen = system.waiting.map { $0.at }
        }
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.now = end + 5000
        signal.keep(try session("done"))
        signal.keep(try session("running", endsAt: next))   // (hardly in life: it shows the order)
        signal.wentAway { world.done += 1 }
        XCTAssertEqual(world.told, [end])
        XCTAssertEqual(waitedThen, [end], "told after the new schedule")
        XCTAssertEqual(system.waiting.map { $0.at }, [next])
        XCTAssertEqual(world.done, 1)
        world.now += 5000
        XCTAssertNil(signal.cameBack(), "the page knows of the first end, and the second is still to come")

        // The first end still to come: nothing is told.
        let (other, _, later) = make()
        other.keep(try session("running", endsAt: end))
        other.wentAway {}
        later.now = end - 30_000
        other.wentAway {}
        XCTAssertEqual(later.told, [])
    }

    /// The same with the second time a moment after the end: the notification may still be on its way, and stays.
    @MainActor
    func testAwayTwiceAsTheEndComesTheNotificationStays() throws {
        let (signal, system, world) = make()
        let end = world.start + 60_000
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.now = end + 100
        signal.keep(try session("done"))
        signal.wentAway { world.done += 1 }
        XCTAssertEqual(world.told, [end])
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
        XCTAssertEqual(world.done, 1, "the app's time in the background must be given back")
        world.now = end + 5000
        XCTAssertEqual(signal.cameBack(), end)
        XCTAssertEqual(system.waiting, [])
    }

    /// And with the second time a moment before the end, the page already told to keep silent for it:
    /// the notification is the only signal that end has, and stays.
    @MainActor
    func testAwayTwiceJustBeforeTheEndThePageToldTheNotificationStays() throws {
        let (signal, system, world) = make()
        let end = world.start + 60_000
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.pass(59_100)
        XCTAssertEqual(world.told, [end], "the page is told a moment before the end")
        world.now = end - 500
        signal.wentAway { world.done += 1 }
        XCTAssertEqual(system.waiting.map { $0.at }, [end], "the end's notification must still wait")
        XCTAssertEqual(world.done, 1, "the app's time in the background must be given back")
        world.now = end + 5000
        XCTAssertEqual(signal.cameBack(), end)
        XCTAssertEqual(system.waiting, [])
    }

    // MARK: Whether the bowl is heard

    /// The settings are those of the moment the app goes away, whatever they were at the start of the glass.
    @MainActor
    func testTheSoundFollowsTheSettingsAsTheAppGoesAway() throws {
        let (signal, system, world) = make()
        signal.keep(try session("running", endsAt: world.start + 60_000))
        signal.wentAway {}
        XCTAssertEqual(system.waiting.map { $0.sound }, ["bowl.wav"], "with no settings told, as the app comes")
        XCTAssertNil(signal.cameBack())
        signal.keep(bowlIsHeard: false)
        XCTAssertEqual(system.waiting, [], "nothing is scheduled while the app is on the screen")
        signal.wentAway {}
        XCTAssertEqual(system.waiting.map { $0.at }, [world.start + 60_000], "it is still shown")
        XCTAssertEqual(system.waiting.map { $0.sound }, [nil])
        XCTAssertNil(signal.cameBack())
        signal.keep(bowlIsHeard: true)
        signal.wentAway {}
        XCTAssertEqual(system.waiting.map { $0.sound }, ["bowl.wav"])
    }

    /// Settings that come only after the app went away still count, as long as the notification waits. The end's
    /// is left alone once the page keeps silent for it, and none is made for a glass that has no end.
    @MainActor
    func testSettingsThatComeLateStillCount() throws {
        let (signal, system, world) = make()
        let end = world.start + 60_000
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        signal.keep(bowlIsHeard: false)
        XCTAssertEqual(system.waiting.map { $0.sound }, [nil])
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
        world.pass(59_100)
        XCTAssertEqual(world.told, [end])
        signal.keep(bowlIsHeard: true)
        XCTAssertEqual(system.waiting.map { $0.at }, [end], "a moment before the end it must not be withdrawn")
        XCTAssertEqual(system.waiting.map { $0.sound }, [nil])

        let (other, idle, _) = make()
        other.keep(try session("paused"))
        other.wentAway {}
        other.keep(bowlIsHeard: false)
        XCTAssertEqual(idle.waiting, [])
    }

    /// Back in the last second the notification stays, and is the one that was made: without a sound.
    @MainActor
    func testOneThatStaysOnTheWayBackKeepsItsSilence() throws {
        let (signal, system, world) = make()
        let end = world.start + 5000
        signal.keep(bowlIsHeard: false)
        signal.keep(try session("running", endsAt: end))
        signal.wentAway {}
        world.pass(4500)
        XCTAssertEqual(signal.cameBack(), end)
        XCTAssertEqual(system.waiting.map { $0.at }, [end])
        XCTAssertEqual(system.waiting.map { $0.sound }, [nil])
    }
}
