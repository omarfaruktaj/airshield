import {
  isValidDomain,
  isValidWildcardDomain,
  normalizeDomain,
  extractDomain,
  isSubdomain,
  getRootDomain,
  domainMatchesPattern,
} from '@/shared/helpers/DomainValidator';

describe('DomainValidator', () => {
  // ── isValidDomain ───────────────────────────────────────────────────

  describe('isValidDomain()', () => {
    it('should return true for valid domains', () => {
      expect(isValidDomain('example.com')).toBe(true);
      expect(isValidDomain('sub.example.com')).toBe(true);
      expect(isValidDomain('deep.sub.example.com')).toBe(true);
      expect(isValidDomain('my-site.org')).toBe(true);
      expect(isValidDomain('cdn2.example123.net')).toBe(true);
    });

    it('should return false for invalid domains', () => {
      expect(isValidDomain('')).toBe(false);
      expect(isValidDomain('notadomain')).toBe(false); // No TLD
      expect(isValidDomain('.example.com')).toBe(false); // Starts with dot
      expect(isValidDomain('example.com.')).toBe(false); // Trailing dot
      expect(isValidDomain('-example.com')).toBe(false); // Starts with hyphen
      expect(isValidDomain('example-.com')).toBe(false); // Ends with hyphen
    });

    it('should return false for non-string input', () => {
      expect(isValidDomain(null as any)).toBe(false);
      expect(isValidDomain(undefined as any)).toBe(false);
      expect(isValidDomain(123 as any)).toBe(false);
    });

    it('should reject private IP ranges', () => {
      expect(isValidDomain('10.0.0.1')).toBe(false);
      expect(isValidDomain('172.16.0.1')).toBe(false);
      expect(isValidDomain('192.168.1.1')).toBe(false);
      expect(isValidDomain('127.0.0.1')).toBe(false);
      expect(isValidDomain('0.0.0.0')).toBe(false);
      expect(isValidDomain('169.254.1.1')).toBe(false);
    });

    it('should accept domains with short TLDs', () => {
      expect(isValidDomain('example.io')).toBe(true);
      expect(isValidDomain('example.ai')).toBe(true);
    });

    it('should reject single-label domains', () => {
      expect(isValidDomain('localhost')).toBe(false);
      expect(isValidDomain('com')).toBe(false);
    });
  });

  // ── isValidWildcardDomain ───────────────────────────────────────────

  describe('isValidWildcardDomain()', () => {
    it('should return true for valid wildcard patterns', () => {
      expect(isValidWildcardDomain('*.example.com')).toBe(true);
      expect(isValidWildcardDomain('*.sub.example.org')).toBe(true);
    });

    it('should return false for invalid wildcard patterns', () => {
      expect(isValidWildcardDomain('example.com')).toBe(false);
      expect(isValidWildcardDomain('*example.com')).toBe(false);
      expect(isValidWildcardDomain('**.example.com')).toBe(false);
      expect(isValidWildcardDomain('*.com')).toBe(false); // Only TLD after wildcard
    });

    it('should return false for non-string input', () => {
      expect(isValidWildcardDomain(null as any)).toBe(false);
      expect(isValidWildcardDomain('' as any)).toBe(false);
    });
  });

  // ── normalizeDomain ─────────────────────────────────────────────────

  describe('normalizeDomain()', () => {
    it('should trim whitespace', () => {
      expect(normalizeDomain('  example.com  ')).toBe('example.com');
    });

    it('should convert to lowercase', () => {
      expect(normalizeDomain('EXAMPLE.COM')).toBe('example.com');
    });

    it('should remove http:// prefix', () => {
      expect(normalizeDomain('http://example.com')).toBe('example.com');
    });

    it('should remove https:// prefix', () => {
      expect(normalizeDomain('https://example.com')).toBe('example.com');
    });

    it('should remove www. prefix', () => {
      expect(normalizeDomain('www.example.com')).toBe('example.com');
    });

    it('should remove path', () => {
      expect(normalizeDomain('example.com/path/to/page')).toBe('example.com');
    });

    it('should remove query string', () => {
      expect(normalizeDomain('example.com?query=value')).toBe('example.com');
    });

    it('should remove port', () => {
      expect(normalizeDomain('example.com:8080')).toBe('example.com');
    });

    it('should remove trailing dot', () => {
      expect(normalizeDomain('example.com.')).toBe('example.com');
    });

    it('should return empty string for empty input', () => {
      expect(normalizeDomain('')).toBe('');
    });

    it('should return empty string for non-string input', () => {
      expect(normalizeDomain(null as any)).toBe('');
    });

    it('should handle complex URLs', () => {
      expect(normalizeDomain('https://www.example.com:443/path?q=1')).toBe('example.com');
    });
  });

  // ── extractDomain ───────────────────────────────────────────────────

  describe('extractDomain()', () => {
    it('should extract domain from plain domain string', () => {
      expect(extractDomain('example.com')).toBe('example.com');
    });

    it('should extract domain from URL', () => {
      expect(extractDomain('https://example.com/path')).toBe('example.com');
    });

    it('should extract domain from URL with www', () => {
      expect(extractDomain('https://www.example.com/path')).toBe('example.com');
    });

    it('should return empty string for invalid input', () => {
      expect(extractDomain('')).toBe('');
      expect(extractDomain('not-a-domain')).toBe('');
    });
  });

  // ── isSubdomain ─────────────────────────────────────────────────────

  describe('isSubdomain()', () => {
    it('should return true for subdomain of parent', () => {
      expect(isSubdomain('sub.example.com', 'example.com')).toBe(true);
      expect(isSubdomain('deep.sub.example.com', 'example.com')).toBe(true);
    });

    it('should return false for same domain', () => {
      expect(isSubdomain('example.com', 'example.com')).toBe(false);
    });

    it('should return false for unrelated domains', () => {
      expect(isSubdomain('other.com', 'example.com')).toBe(false);
    });

    it('should return false for empty strings', () => {
      expect(isSubdomain('', 'example.com')).toBe(false);
      expect(isSubdomain('sub.example.com', '')).toBe(false);
    });

    it('should handle case-insensitively', () => {
      expect(isSubdomain('SUB.EXAMPLE.COM', 'example.com')).toBe(true);
    });
  });

  // ── getRootDomain ───────────────────────────────────────────────────

  describe('getRootDomain()', () => {
    it('should extract root domain from subdomain', () => {
      expect(getRootDomain('sub.example.com')).toBe('example.com');
      expect(getRootDomain('deep.sub.example.com')).toBe('example.com');
    });

    it('should return domain as-is if already root', () => {
      expect(getRootDomain('example.com')).toBe('example.com');
    });

    it('should handle two-part TLDs correctly', () => {
      expect(getRootDomain('sub.example.co.uk')).toBe('example.co.uk');
      expect(getRootDomain('sub.example.com.au')).toBe('example.com.au');
    });

    it('should return empty string for empty input', () => {
      expect(getRootDomain('')).toBe('');
    });
  });

  // ── domainMatchesPattern ────────────────────────────────────────────

  describe('domainMatchesPattern()', () => {
    it('should match exact domain', () => {
      expect(domainMatchesPattern('example.com', 'example.com')).toBe(true);
    });

    it('should match wildcard pattern', () => {
      expect(domainMatchesPattern('sub.example.com', '*.example.com')).toBe(true);
    });

    it('should match wildcard with root domain', () => {
      expect(domainMatchesPattern('example.com', '*.example.com')).toBe(true);
    });

    it('should match subdomain of pattern domain', () => {
      expect(domainMatchesPattern('sub.example.com', 'example.com')).toBe(true);
    });

    it('should not match unrelated domains', () => {
      expect(domainMatchesPattern('other.com', 'example.com')).toBe(false);
    });

    it('should return false for empty inputs', () => {
      expect(domainMatchesPattern('', 'example.com')).toBe(false);
      expect(domainMatchesPattern('example.com', '')).toBe(false);
    });
  });
});
