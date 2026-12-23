import Foundation

/// A call into the page: the functions of window.Hourglass.shell (bridge design 5).
enum PageCall: Equatable {
    /// The app has left the screen.
    case wentAway
    /// The app is on the screen again.
    case cameBack
    /// An interruption of the sound has ended. Not called yet: #100 listens for it.
    case interruptionEnded
    /// A Home Screen quick action, with the app open. Not called yet: #99.
    case quickAction(durationMs: Int)
    /// The shell has signalled this end itself. Not called yet: EndSignal has nothing to tell before #95.
    case endSignalled(at: Int)

    /// The call as JavaScript, guarded: the page may not have started.
    var script: String {
        return "window.Hourglass && window.Hourglass.shell ? window.Hourglass.shell." + function + " : null"
    }

    private var function: String {
        switch self {
        case .wentAway: return "wentAway()"
        case .cameBack: return "cameBack()"
        case .interruptionEnded: return "interruptionEnded()"
        case .quickAction(let durationMs): return "quickAction(\(durationMs))"
        case .endSignalled(let at): return "endSignalled(\(at))"
        }
    }
}
