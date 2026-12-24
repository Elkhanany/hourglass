import UIKit

/// The shell's own note, shown over the web view when the page has stopped too often: plain words
/// and one button, with nothing of the page in it.
@MainActor
final class StoppedNote: UIView {
    static let identifier = "stopped-note"

    private let onTryAgain: () -> Void

    init(look: Look, onTryAgain: @escaping () -> Void) {
        self.onTryAgain = onTryAgain
        super.init(frame: .zero)
        backgroundColor = look.backgroundColor
        accessibilityIdentifier = StoppedNote.identifier
        accessibilityViewIsModal = true

        let label = UILabel()
        label.text = "Hourglass has stopped."
        label.textColor = look.inkColor
        label.font = UIFont.preferredFont(forTextStyle: .body)
        label.adjustsFontForContentSizeCategory = true
        label.textAlignment = .center
        label.numberOfLines = 0

        let button = UIButton(type: .system)
        button.setTitle("Try again", for: .normal)
        button.setTitleColor(look.inkColor, for: .normal)
        button.titleLabel?.font = UIFont.preferredFont(forTextStyle: .headline)
        button.titleLabel?.adjustsFontForContentSizeCategory = true
        button.addTarget(self, action: #selector(tryAgain), for: .touchUpInside)

        let stack = UIStackView(arrangedSubviews: [label, button])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 16
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),
            stack.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -24),
            button.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
            button.widthAnchor.constraint(greaterThanOrEqualToConstant: 88)
        ])
    }

    required init?(coder: NSCoder) {
        fatalError("StoppedNote is made in code")
    }

    @objc private func tryAgain() {
        onTryAgain()
    }
}
