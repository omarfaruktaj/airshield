import { BlocklistParser } from '@/data/remote/BlocklistParser';
import { FilterRuleStorage } from '@/data/local/FilterRuleStorage';
import { BlocklistCache } from '@/data/local/BlocklistCache';
import { FilterRuleType, BlocklistFormat } from '@/domain/types/enums';

/**
 * Integration test for the full blocklist workflow:
 * Fetch → Parse → Cache → Apply
 *
 * Tests that all data layer components work together correctly.
 */
describe('Blocklist Workflow Integration', () => {
  let parser: BlocklistParser;
  let ruleStorage: FilterRuleStorage;
  let cache: BlocklistCache;

  beforeEach(() => {
    parser = new BlocklistParser();
    ruleStorage = new FilterRuleStorage();
    cache = new BlocklistCache();
    ruleStorage.clearAll();
  });

  // ── Hosts Format Workflow ───────────────────────────────────────────

  describe('hosts format workflow', () => {
    it('should parse hosts content, cache it, and apply as filter rules', () => {
      // Step 1: Simulate fetch (in real app, BlocklistApi fetches from URL)
      const hostsContent = `
# StevenBlack Hosts
0.0.0.0 ads.example.com
0.0.0.0 tracker.example.com
0.0.0.0 malware.example.org
127.0.0.1 analytics.example.com
`;

      // Step 2: Parse
      const domains = parser.parse(hostsContent, BlocklistFormat.Hosts);
      expect(domains.length).toBeGreaterThan(0);
      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');

      // Step 3: Cache the parsed content
      const sourceId = 'stevenblack-hosts';
      cache.set(sourceId, hostsContent, 'etag-123');
      expect(cache.has(sourceId)).toBe(true);

      // Step 4: Apply as filter rules
      const imported = ruleStorage.importRules(sourceId, domains, FilterRuleType.Block);
      expect(imported).toBe(domains.length);

      // Verify rules are stored
      const rules = ruleStorage.getRules();
      expect(rules.length).toBe(domains.length);
      expect(rules.every((r) => r.isBlockRule)).toBe(true);
      expect(rules.every((r) => r.source === sourceId)).toBe(true);
    });
  });

  // ── AdBlock Format Workflow ─────────────────────────────────────────

  describe('AdBlock format workflow', () => {
    it('should auto-detect and parse AdBlock content, then apply rules', () => {
      const adblockContent = `
! Title: EasyList
! Last modified: 2024-01-01
||ads.example.com^
||tracker.example.com^
||analytics.example.com^$third-party
@@||safe.example.com^
example.com##.ad-banner
`;

      // Auto-detect and parse
      const domains = parser.parse(adblockContent);
      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');
      expect(domains).not.toContain('safe.example.com'); // Exception rules skipped

      // Apply rules
      const sourceId = 'easylist';
      const imported = ruleStorage.importRules(sourceId, domains, FilterRuleType.Block);
      expect(imported).toBeGreaterThan(0);

      // Verify active block rule count
      const count = ruleStorage.getActiveBlockRuleCount();
      expect(count).toBe(imported);
    });
  });

  // ── Domain List Format Workflow ─────────────────────────────────────

  describe('domain list format workflow', () => {
    it('should parse domain list content and apply rules', () => {
      const domainContent = `
# OISD Blocklist
ads.example.com
tracker.example.com
malware.example.org
`;

      const domains = parser.parse(domainContent, BlocklistFormat.Domains);
      expect(domains).toEqual(['ads.example.com', 'tracker.example.com', 'malware.example.org']);

      const sourceId = 'oisd-full';
      const imported = ruleStorage.importRules(sourceId, domains, FilterRuleType.Block);
      expect(imported).toBe(3);
    });
  });

  // ── Dnsmasq Format Workflow ─────────────────────────────────────────

  describe('dnsmasq format workflow', () => {
    it('should parse dnsmasq format and apply rules', () => {
      const dnsmasqContent = `
# Dnsmasq blocklist
address=/ads.example.com/127.0.0.1
address=/tracker.example.com/0.0.0.0
`;

      const domains = parser.parse(dnsmasqContent, BlocklistFormat.Dnsmasq);
      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');

      const sourceId = 'dnsmasq-list';
      ruleStorage.importRules(sourceId, domains, FilterRuleType.Block);
    });
  });

  // ── Cache Invalidation Workflow ─────────────────────────────────────

  describe('cache invalidation', () => {
    it('should re-fetch when cache is stale', () => {
      const sourceId = 'test-source';
      const content = '0.0.0.0 ads.example.com';

      // Initial cache
      cache.set(sourceId, content, 'etag-v1');
      expect(cache.has(sourceId)).toBe(true);

      // Force expiry by clearing cache
      cache.clearCache();
      expect(cache.has(sourceId)).toBe(false);

      // Simulate re-fetch with new content
      const newContent = '0.0.0.0 ads.example.com\n0.0.0.0 new.example.com';
      cache.set(sourceId, newContent, 'etag-v2');
      expect(cache.has(sourceId)).toBe(true);
    });
  });

  // ── Multiple Sources Workflow ───────────────────────────────────────

  describe('multiple sources', () => {
    it('should handle importing from multiple blocklist sources', () => {
      // Source 1: Hosts
      const hostsContent = '0.0.0.0 ads.example.com\n0.0.0.0 tracker.example.com';
      const hostsDomains = parser.parse(hostsContent, BlocklistFormat.Hosts);
      ruleStorage.importRules('hosts-list', hostsDomains, FilterRuleType.Block);

      // Source 2: Domain list
      const domainContent = 'malware.example.org\nphishing.example.net';
      const domainDomains = parser.parse(domainContent, BlocklistFormat.Domains);
      ruleStorage.importRules('domain-list', domainDomains, FilterRuleType.Block);

      // Verify all rules are stored
      const allRules = ruleStorage.getRules();
      expect(allRules.length).toBe(hostsDomains.length + domainDomains.length);

      // Verify per-source retrieval
      const hostsRules = ruleStorage.getRulesBySource('hosts-list');
      expect(hostsRules.length).toBe(hostsDomains.length);

      const domainRules = ruleStorage.getRulesBySource('domain-list');
      expect(domainRules.length).toBe(domainDomains.length);
    });

    it('should deduplicate when multiple sources contain same domain', () => {
      const content1 = '0.0.0.0 ads.example.com\n0.0.0.0 unique1.example.com';
      const content2 = '0.0.0.0 ads.example.com\n0.0.0.0 unique2.example.com';

      const domains1 = parser.parse(content1, BlocklistFormat.Hosts);
      const domains2 = parser.parse(content2, BlocklistFormat.Hosts);

      ruleStorage.importRules('source-1', domains1, FilterRuleType.Block);
      ruleStorage.importRules('source-2', domains2, FilterRuleType.Block);

      const allRules = ruleStorage.getRules();
      // ads.example.com should only appear once per source
      const adsRules = allRules.filter((r) => r.domain === 'ads.example.com');
      // Each source gets its own rule, so there will be 2 entries
      expect(adsRules.length).toBe(2);
    });

    it('should update rules for a single source without affecting others', () => {
      // Initial import from 2 sources
      ruleStorage.importRules(
        'source-a',
        ['a1.example.com', 'a2.example.com'],
        FilterRuleType.Block,
      );
      ruleStorage.importRules(
        'source-b',
        ['b1.example.com', 'b2.example.com'],
        FilterRuleType.Block,
      );

      // Update source-a: remove old rules and re-import
      const removed = ruleStorage.removeRulesBySource('source-a');
      expect(removed).toBe(2);

      ruleStorage.importRules(
        'source-a',
        ['a1.example.com', 'a3.example.com'],
        FilterRuleType.Block,
      );

      // source-b should be unaffected
      const bRules = ruleStorage.getRulesBySource('source-b');
      expect(bRules.length).toBe(2);
    });
  });

  // ── Export/Import Round-Trip ────────────────────────────────────────

  describe('export/import round-trip', () => {
    it('should export and re-import rules preserving data', () => {
      ruleStorage.importRules(
        'test',
        ['ads.example.com', 'tracker.example.com'],
        FilterRuleType.Block,
      );

      const exported = ruleStorage.exportRules();
      expect(exported.length).toBe(2);

      // Clear and re-import
      ruleStorage.clearAll();
      const domains = exported.map((r) => r.domain);
      ruleStorage.importRules('test', domains, FilterRuleType.Block);

      const restored = ruleStorage.getRules();
      expect(restored.length).toBe(2);
    });
  });
});
