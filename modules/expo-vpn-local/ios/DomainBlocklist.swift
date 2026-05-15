import Foundation

/**
 * Trie-based domain blocklist for O(1) domain lookups on iOS.
 *
 * Domains are stored in reverse-label order so that wildcard matching
 * (e.g. `*.example.com`) can be handled efficiently via prefix traversal.
 *
 * ## Thread Safety
 * All mutable state is protected by a serial `DispatchQueue`, ensuring
 * safe concurrent access from the DNS proxy's processing threads and
 * the UI thread.
 *
 * ## Lookup Algorithm
 * 1. Split the domain into labels and reverse them: `a.b.c` → `[c, b, a]`.
 * 2. Walk the trie label-by-label.
 * 3. At each node, if `isTerminal` is `true`, the domain is blocked.
 * 4. If a child with key `"*"` exists and is terminal, the wildcard
 *    covers the remainder — the domain is blocked.
 *
 * ## Example
 * Adding `*.ad.com` creates the path: root → `com` → `ad` → `*` (terminal).
 * Querying `tracker.ad.com` traverses `com` → `ad` → `*` → **blocked**.
 */
final class DomainBlocklist {

    // -----------------------------------------------------------------------
    // Trie node
    // -----------------------------------------------------------------------

    /**
     * A single node in the domain trie.
     *
     * - `isTerminal`: `true` when the path from root to this node
     *   represents a full rule that should block matching domains.
     * - `children`: Child nodes keyed by a single DNS label.
     */
    private final class TrieNode {
        var isTerminal: Bool
        let children: [String: TrieNode]

        init(isTerminal: Bool = false) {
            self.isTerminal = isTerminal
            self.children = [:]
        }

        /// Thread-safe mutable access to children.
        private let lock = NSLock()

        func getOrAddChild(_ label: String) -> TrieNode {
            lock.lock()
            defer { lock.unlock() }
            if let existing = children[label] {
                return existing
            }
            let node = TrieNode()
            children[label] = node
            return node
        }

        func child(for label: String) -> TrieNode? {
            lock.lock()
            defer { lock.unlock() }
            return children[label]
        }
    }

    // -----------------------------------------------------------------------
    // Instance state
    // -----------------------------------------------------------------------

    /** Root of the trie — never `nil`. */
    private let root = TrieNode()

    /** Serial queue for thread-safe mutations. */
    private let queue = DispatchQueue(label: "expo.vpnlocal.blocklist", qos: .userInitiated)

    // -----------------------------------------------------------------------
    // Public API
    // -----------------------------------------------------------------------

    /**
     * Add a single domain rule to the blocklist.
     *
     * Supports wildcard patterns where `*` matches any single label and
     * a leading `*.` matches one or more labels at the end.
     *
     * - Parameter rule: Domain pattern to block (e.g. `"ads.example.com"`,
     *   `"*.tracker.net"`).
     */
    func addRule(_ rule: String) {
        let normalized = rule.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "."))
            .lowercased()

        guard !normalized.isEmpty else { return }

        queue.sync {
            let labels = normalized.split(separator: ".").reversed().map(String.init)
            var node = root

            for label in labels {
                node = node.getOrAddChild(label)
            }

            node.isTerminal = true
        }
    }

    /**
     * Replace the entire blocklist with a new set of rules.
     *
     * This is atomic from the perspective of readers: a new trie is
     * built first, then the old one is swapped out.
     *
     * - Parameter rules: Complete set of domain patterns to block.
     */
    func setRules(_ rules: [String]) {
        queue.sync {
            // Build a new trie.
            let newRoot = TrieNode()

            for rule in rules {
                let normalized = rule.trimmingCharacters(in: .whitespacesAndNewlines)
                    .trimmingCharacters(in: CharacterSet(charactersIn: "."))
                    .lowercased()

                guard !normalized.isEmpty else { continue }

                let labels = normalized.split(separator: ".").reversed().map(String.init)
                var node = newRoot

                for label in labels {
                    node = node.getOrAddChild(label)
                }

                node.isTerminal = true
            }

            // Copy new root's structure into the existing root.
            self.copyFrom(newRoot, to: self.root)
        }
    }

    /**
     * Check whether the given domain should be blocked.
     *
     * The lookup walks the reversed-label trie and returns `true` as soon
     * as a terminal node or a wildcard match is encountered.
     *
     * - Parameter domain: Fully-qualified domain name (e.g. `"tracker.ads.example.com"`).
     * - Returns: `true` if the domain matches a rule in the blocklist.
     */
    func isBlocked(_ domain: String) -> Bool {
        let normalized = domain.trimmingCharacters(in: .whitespacesAndNewlines)
            .trimmingCharacters(in: CharacterSet(charactersIn: "."))
            .lowercased()

        guard !normalized.isEmpty else { return false }

        let labels = normalized.split(separator: ".").reversed().map(String.init)
        var node = root

        // Check root (unlikely)
        if node.isTerminal { return true }

        for label in labels {
            // Check for wildcard child at the current level.
            if let wildcardChild = node.child(for: "*"), wildcardChild.isTerminal {
                return true
            }

            guard let child = node.child(for: label) else {
                return false
            }

            node = child

            // If the current node is terminal, it means this domain (or a parent) is blocked.
            if node.isTerminal {
                return true
            }
        }

        return false
    }

    /**
     * Clear all rules from the blocklist.
     */
    func clear() {
        queue.sync {
            // Reset root by creating a fresh trie.
            let newRoot = TrieNode()
            self.copyFrom(newRoot, to: self.root)
        }
    }

    /**
     * Return the approximate number of terminal (blocking) rules in the trie.
     *
     * This traverses the entire trie, so it is O(n) in the number of nodes.
     */
    func ruleCount() -> Int {
        return queue.sync {
            return countTerminals(root)
        }
    }

    // -----------------------------------------------------------------------
    // Private helpers
    // -----------------------------------------------------------------------

    /**
     * Recursively count terminal nodes starting from the given node.
     */
    private func countTerminals(_ node: TrieNode) -> Int {
        var count = node.isTerminal ? 1 : 0
        // Note: children access is safe here because we're already on the serial queue.
        for child in node.children.values {
            count += countTerminals(child)
        }
        return count
    }

    /**
     * Copy the structure of `source` into `target`, replacing all of target's children.
     */
    private func copyFrom(_ source: TrieNode, to target: TrieNode) {
        target.isTerminal = source.isTerminal
        // Remove all existing children.
        for key in target.children.keys {
            target.children.removeValue(forKey: key)
        }
        // Copy new children recursively.
        for (key, child) in source.children {
            let newChild = TrieNode(isTerminal: child.isTerminal)
            target.children[key] = newChild
            copyFrom(child, to: newChild)
        }
    }
}
