import Foundation
import UserNotifications

/// The system's side of the end's notifications: the permission, the requests, and taking them back.
/// There is one for the app. Nothing here runs in the background: the system delivers by itself.
@MainActor
final class EndNotifications: NSObject, EndNotifying {
    static let shared = EndNotifications()

    /// The app's own names. They are always the same few, so what an earlier run of the app left can
    /// be taken back without asking what is there, and nothing else is touched.
    static let prefix = "hourglass.glass."
    static let endIdentifier = prefix + "end"
    static let phaseIdentifiers = (1..<EndSchedule.most).map { prefix + "phase.\($0)" }

    /// The requests handed over and not yet answered for, counted on the main actor.
    @MainActor
    private final class Tally {
        var left: Int
        var isEndTaken = false
        init(_ left: Int) { self.left = left }
    }

    private let center = UNUserNotificationCenter.current()
    private var hasAsked = false
    /// Whether one of ours may still come by right. One that comes later was taken back too late.
    private var areOut = false

    private override init() {
        super.init()
        center.delegate = self   // (held weakly there; `shared` lives as long as the app)
    }

    func ask() {
        guard !hasAsked else { return }
        hasAsked = true
        center.getNotificationSettings { @Sendable settings in
            guard settings.authorizationStatus == .notDetermined else { return }
            // Whatever the answer, it is looked up anew each time the app goes away.
            UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound]) { @Sendable _, _ in }
        }
    }

    func mayNotify(_ then: @escaping @MainActor @Sendable (Bool) -> Void) {
        center.getNotificationSettings { @Sendable settings in
            let isAllowed = EndNotifications.allows(settings.authorizationStatus)
            DispatchQueue.main.async { MainActor.assumeIsolated { then(isAllowed) } }
        }
    }

    /// Refused, or not answered yet: no.
    nonisolated static func allows(_ status: UNAuthorizationStatus) -> Bool {
        return status == .authorized || status == .provisional
    }

    func schedule(_ notices: [EndNotice], _ then: @escaping @MainActor @Sendable (Bool) -> Void) {
        withdraw()
        guard !notices.isEmpty else {
            then(false)
            return
        }
        areOut = true
        let tally = Tally(notices.count)
        for request in EndNotifications.requests(for: notices, at: Date()) {
            let isEnd = request.identifier == EndNotifications.endIdentifier
            center.add(request) { @Sendable error in
                let isTaken = error == nil
                DispatchQueue.main.async {
                    MainActor.assumeIsolated {
                        if isEnd { tally.isEndTaken = isTaken }
                        tally.left -= 1
                        if tally.left == 0 { then(tally.isEndTaken) }
                    }
                }
            }
        }
    }

    func withdraw() {
        center.removePendingNotificationRequests(withIdentifiers: EndNotifications.phaseIdentifiers + [EndNotifications.endIdentifier])
    }

    func takeBack(keepingTheEnd: Bool) {
        areOut = keepingTheEnd
        let identifiers = EndNotifications.phaseIdentifiers + (keepingTheEnd ? [] : [EndNotifications.endIdentifier])
        center.removePendingNotificationRequests(withIdentifiers: identifiers)
        center.removeDeliveredNotifications(withIdentifiers: identifiers)
    }

    /// The notifications as the system takes them.
    static func requests(for notices: [EndNotice], at date: Date) -> [UNNotificationRequest] {
        var requests: [UNNotificationRequest] = []
        var phases = phaseIdentifiers.makeIterator()
        for notice in notices {
            guard let identifier = notice.kind == .end ? endIdentifier : phases.next() else { continue }
            let content = UNMutableNotificationContent()
            content.title = notice.title
            content.body = notice.body
            content.threadIdentifier = prefix + "thread"
            content.sound = sound(notice.sound)
            // (the interval must be above zero, or the system ends the app)
            let interval = max(0.1, Double(notice.at) / 1000 - date.timeIntervalSince1970)
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
            requests.append(UNNotificationRequest(identifier: identifier, content: content, trigger: trigger))
        }
        return requests
    }

    /// The app's own sound, or the system's where the file is not in the bundle. None where the notice has none.
    private static func sound(_ file: String?) -> UNNotificationSound? {
        guard let file = file else { return nil }
        return isInTheBundle(file) ? UNNotificationSound(named: UNNotificationSoundName(rawValue: file)) : UNNotificationSound.default
    }

    /// How one that comes with the app on the screen is shown: with its sound, if it has one. One that was
    /// taken back, and slipped through, not at all.
    nonisolated static func presentation(isOut: Bool, hasSound: Bool) -> UNNotificationPresentationOptions {
        guard isOut else { return [] }
        return hasSound ? [.banner, .list, .sound] : [.banner, .list]
    }

    static func isInTheBundle(_ file: String) -> Bool {
        return Bundle.main.url(forResource: file, withExtension: nil) != nil
    }
}

extension EndNotifications: UNUserNotificationCenterDelegate {
    /// One of ours that comes with the app on the screen: shown if it comes as the app is on its way
    /// back, and not if it was taken back and slipped through, for then the page rings.
    /// (The Objective-C name is written out: a near miss of the Swift one would compile, and never be called.)
    @objc(userNotificationCenter:willPresentNotification:withCompletionHandler:)
    nonisolated func userNotificationCenter(_ center: UNUserNotificationCenter, willPresent notification: UNNotification,
                                            withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void) {
        let hasSound = notification.request.content.sound != nil
        DispatchQueue.main.async {
            MainActor.assumeIsolated {
                completionHandler(EndNotifications.presentation(isOut: self.areOut, hasSound: hasSound))
            }
        }
    }
}

extension EndSignal {
    /// The app's own.
    convenience init() {
        self.init(notifier: EndNotifications.shared)
    }
}
