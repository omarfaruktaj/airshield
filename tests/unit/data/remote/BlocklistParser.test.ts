import { BlocklistParser } from '@/data/remote/BlocklistParser';
import { BlocklistFormat } from '@/domain/types/enums';

describe('BlocklistParser', () => {
  let parser: BlocklistParser;

  beforeEach(() => {
    parser = new BlocklistParser();
  });

  // ── Hosts Format ────────────────────────────────────────────────────

  describe('parseHostsFormat()', () => {
    it('should parse standard hosts file entries', () => {
      const content = `
# Comment line
0.0.0.0 ads.example.com
127.0.0.1 tracker.example.com
::1 localhost.example.com
`;
      const domains = parser.parseHostsFormat(content);

      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');
      expect(domains).toContain('localhost.example.com');
      expect(domains).toHaveLength(3);
    });

    it('should parse hosts with multiple domains per line', () => {
      const content = '0.0.0.0 ad1.example.com ad2.example.com ad3.example.com';
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['ad1.example.com', 'ad2.example.com', 'ad3.example.com']);
    });

    it('should skip inline comments', () => {
      const content = '0.0.0.0 ads.example.com # this is a comment';
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should skip invalid IP addresses', () => {
      const content = '192.168.1.1 internal.example.com\n0.0.0.0 valid.example.com';
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['valid.example.com']);
    });

    it('should deduplicate domains', () => {
      const content = `
0.0.0.0 ads.example.com
127.0.0.1 ads.example.com
`;
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should lowercase domains', () => {
      const content = '0.0.0.0 ADS.EXAMPLE.COM';
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should skip lines with only IP address', () => {
      const content = '0.0.0.0';
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual([]);
    });

    it('should skip empty lines and comments', () => {
      const content = `
# Header comment

0.0.0.0 ads.example.com

# Another comment
`;
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should support IP "0" as shorthand', () => {
      const content = '0 ads.example.com';
      const domains = parser.parseHostsFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });
  });

  // ── AdBlock / AdGuard Format ────────────────────────────────────────

  describe('parseAdBlockFormat()', () => {
    it('should parse ||domain.com^ patterns', () => {
      const content = `
! Title: Example Blocklist
||ads.example.com^
||tracker.example.com^
`;
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');
    });

    it('should parse element hiding rules with domain', () => {
      const content = 'example.com##.ad-banner';
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toContain('example.com');
    });

    it('should skip exception rules (@@)', () => {
      const content = `
||ads.example.com^
@@||safe.example.com^
`;
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toContain('ads.example.com');
      expect(domains).not.toContain('safe.example.com');
    });

    it('should skip comments and metadata', () => {
      const content = `
! Title: Test
! Last modified: 2024-01-01
[Adblock Plus 2.0]
||ads.example.com^
`;
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should parse plain domain patterns', () => {
      const content = 'ads.example.com^';
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toContain('ads.example.com');
    });

    it('should deduplicate domains', () => {
      const content = `
||ads.example.com^
||ads.example.com^
`;
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should skip empty lines', () => {
      const content = `

||ads.example.com^

||tracker.example.com^

`;
      const domains = parser.parseAdBlockFormat(content);

      expect(domains).toHaveLength(2);
    });
  });

  // ── Domain List Format ──────────────────────────────────────────────

  describe('parseDomainList()', () => {
    it('should parse simple domain list', () => {
      const content = `
# Comment
ads.example.com
tracker.example.com
malware.example.org
`;
      const domains = parser.parseDomainList(content);

      expect(domains).toEqual(['ads.example.com', 'tracker.example.com', 'malware.example.org']);
    });

    it('should skip // style comments', () => {
      const content = `
// This is a comment
ads.example.com
`;
      const domains = parser.parseDomainList(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should handle inline comments', () => {
      const content = 'ads.example.com # inline comment';
      const domains = parser.parseDomainList(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should deduplicate domains', () => {
      const content = `
ads.example.com
ads.example.com
`;
      const domains = parser.parseDomainList(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should lowercase domains', () => {
      const content = 'ADS.EXAMPLE.COM';
      const domains = parser.parseDomainList(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should skip invalid domains', () => {
      const content = `
ads.example.com
not-valid!
tracker.example.com
`;
      const domains = parser.parseDomainList(content);

      expect(domains).toEqual(['ads.example.com', 'tracker.example.com']);
    });
  });

  // ── Dnsmasq Format ──────────────────────────────────────────────────

  describe('parseDnsmasqFormat()', () => {
    it('should parse dnsmasq address entries', () => {
      const content = `
# Comment
address=/ads.example.com/127.0.0.1
address=/tracker.example.com/0.0.0.0
`;
      const domains = parser.parseDnsmasqFormat(content);

      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');
    });

    it('should parse entries without IP', () => {
      const content = 'address=/ads.example.com/';
      const domains = parser.parseDnsmasqFormat(content);

      expect(domains).toContain('ads.example.com');
    });

    it('should deduplicate domains', () => {
      const content = `
address=/ads.example.com/127.0.0.1
address=/ads.example.com/0.0.0.0
`;
      const domains = parser.parseDnsmasqFormat(content);

      expect(domains).toEqual(['ads.example.com']);
    });

    it('should skip invalid lines', () => {
      const content = `
some random line
address=/valid.example.com/127.0.0.1
`;
      const domains = parser.parseDnsmasqFormat(content);

      expect(domains).toEqual(['valid.example.com']);
    });
  });

  // ── Auto-Detection ──────────────────────────────────────────────────

  describe('detectFormat()', () => {
    it('should detect hosts format', () => {
      const content = `
0.0.0.0 ads.example.com
0.0.0.0 tracker.example.com
127.0.0.1 malware.example.org
`;
      expect(parser.detectFormat(content)).toBe(BlocklistFormat.Hosts);
    });

    it('should detect AdBlock format', () => {
      const content = `
! Title: Test
||ads.example.com^
||tracker.example.com^
`;
      expect(parser.detectFormat(content)).toBe(BlocklistFormat.AdGuard);
    });

    it('should detect AdGuard format by metadata', () => {
      const content = `
! Title: AdGuard Base
! Last modified: 2024-01-01
! Homepage: https://adguard.com
||ads.example.com^
`;
      expect(parser.detectFormat(content)).toBe(BlocklistFormat.AdGuard);
    });

    it('should detect dnsmasq format', () => {
      const content = `
address=/ads.example.com/127.0.0.1
address=/tracker.example.com/0.0.0.0
`;
      expect(parser.detectFormat(content)).toBe(BlocklistFormat.Dnsmasq);
    });

    it('should detect domain list format', () => {
      const content = `
ads.example.com
tracker.example.com
malware.example.org
`;
      expect(parser.detectFormat(content)).toBe(BlocklistFormat.Domains);
    });

    it('should default to Domains format for ambiguous content', () => {
      const content = '';
      expect(parser.detectFormat(content)).toBe(BlocklistFormat.Domains);
    });
  });

  // ── parse() with auto-detection ─────────────────────────────────────

  describe('parse()', () => {
    it('should auto-detect and parse hosts format', () => {
      const content = '0.0.0.0 ads.example.com\n0.0.0.0 tracker.example.com';
      const domains = parser.parse(content);

      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');
    });

    it('should use specified format when provided', () => {
      const content = '0.0.0.0 ads.example.com';
      const domains = parser.parse(content, BlocklistFormat.Hosts);

      expect(domains).toContain('ads.example.com');
    });

    it('should fallback to domain list for unknown formats', () => {
      const content = 'ads.example.com\ntracker.example.com';
      const domains = parser.parse(content, BlocklistFormat.Domains);

      expect(domains).toContain('ads.example.com');
      expect(domains).toContain('tracker.example.com');
    });
  });
});
