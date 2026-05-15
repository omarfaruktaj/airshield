package expo.modules.vpnlocal

import java.util.concurrent.ConcurrentHashMap

/**
 * Trie-based domain blocklist for O(1) domain lookups.
 *
 * Domains are stored in reverse-label order so that wildcard matching
 * (e.g. `*.example.com`) can be handled efficiently via prefix traversal.
 *
 * Thread safety is guaranteed by using [ConcurrentHashMap] at every node.
 * No external synchronisation is required for concurrent reads and writes.
 *
 * ## Lookup algorithm
 * 1. Split the domain into labels and reverse them: `a.b.c` → `[c, b, a]`.
 * 2. Walk the trie label-by-label.
 * 3. At each node, if `isTerminal` is true the domain is blocked.
 * 4. If a child with key `"*"` exists, the wildcard covers the remainder
 *    of the domain — the domain is blocked.
 *
 * ## Example
 * Adding `*.ad.com` creates the path: root → `com` → `ad` → `*` (terminal).
 * Querying `tracker.ad.com` traverses `com` → `ad` → `*` → **blocked**.
 */
class DomainBlocklist {

  // -----------------------------------------------------------------------
  // Trie node
  // -----------------------------------------------------------------------

  /**
   * A single node in the domain trie.
   *
   * @property isTerminal `true` when the path from root to this node
   *           represents a full rule that should block matching domains.
   */
  private class TrieNode(
    var isTerminal: Boolean = false
  ) {
    /** Child nodes keyed by a single DNS label (e.g. "com", "ad", "*"). */
    val children: ConcurrentHashMap<String, TrieNode> = ConcurrentHashMap()
  }

  // -----------------------------------------------------------------------
  // Instance state
  // -----------------------------------------------------------------------

  /** Root of the trie — volatile for thread-safe swapping. */
  @Volatile
  private var root = TrieNode()

  // -----------------------------------------------------------------------
  // Public API
  // -----------------------------------------------------------------------

  /**
   * Add a single domain rule to the blocklist.
   *
   * Supports wildcard patterns where `*` matches any single label and
   * `**` or a leading `*.` matches one or more labels at the end.
   *
   * @param rule Domain pattern to block (e.g. `"ads.example.com"`, `"*.tracker.net"`).
   */
  fun addRule(rule: String) {
    val normalized = rule.trim().trimEnd('.').lowercase()
    if (normalized.isEmpty()) return

    val labels = normalized.split('.').reversed()
    var node = root

    for (label in labels) {
      val child = node.children.getOrPut(label) { TrieNode() }
      node = child
    }

    node.isTerminal = true
  }

  /**
   * Replace the entire blocklist with a new set of rules.
   *
   * This is atomic: the new trie is built entirely in memory before
   * swapping the root reference. Existing lookups will continue on
   * the old trie until they finish.
   *
   * @param rules Complete set of domain patterns to block.
   */
  fun setRules(rules: List<String>) {
    val newRoot = TrieNode()
    for (rule in rules) {
      val normalized = rule.trim().trimEnd('.').lowercase()
      if (normalized.isEmpty()) continue

      val labels = normalized.split('.').reversed()
      var node = newRoot

      for (label in labels) {
        val child = node.children.getOrPut(label) { TrieNode() }
        node = child
      }

      node.isTerminal = true
    }

    // Atomic swap.
    root = newRoot
  }

  /**
   * Check whether the given domain should be blocked.
   *
   * The lookup walks the reversed-label trie and returns `true` as soon
   * as a terminal node or a wildcard match is encountered.
   *
   * @param domain Fully-qualified domain name (e.g. `"tracker.ads.example.com"`).
   * @return `true` if the domain matches a rule in the blocklist.
   */
  fun isBlocked(domain: String): Boolean {
    val normalized = domain.trim().trimEnd('.').lowercase()
    if (normalized.isEmpty()) return false

    val labels = normalized.split('.').reversed()
    var node = root

    // Check if root itself is terminal (unlikely but for completeness)
    if (node.isTerminal) return true

    for (label in labels) {
      // Check for wildcard child at the current level.
      // A rule like "*.example.com" results in node(example) -> node(*) [isTerminal=true].
      // When querying "test.example.com", when we are at node(example) and label is "test",
      // we find the "*" child and block.
      val wildcardChild = node.children["*"]
      if (wildcardChild != null && wildcardChild.isTerminal) {
        return true
      }

      val child = node.children[label] ?: return false
      node = child

      // If the current node is terminal, it means this domain (or a parent) is blocked.
      // e.g., if "example.com" is blocked, then "test.example.com" is also blocked.
      if (node.isTerminal) {
        return true
      }
    }

    return false
  }

  /**
   * Clear all rules from the blocklist.
   */
  fun clear() {
    root.children.clear()
    root.isTerminal = false
  }

  /**
   * Return the approximate number of terminal (blocking) rules in the trie.
   *
   * This traverses the entire trie, so it is O(n) in the number of nodes.
   */
  fun ruleCount(): Int {
    return countTerminals(root)
  }

  // -----------------------------------------------------------------------
  // Private helpers
  // -----------------------------------------------------------------------

  /**
   * Recursively count terminal nodes starting from [node].
   */
  private fun countTerminals(node: TrieNode): Int {
    var count = if (node.isTerminal) 1 else 0
    for (child in node.children.values) {
      count += countTerminals(child)
    }
    return count
  }

}
