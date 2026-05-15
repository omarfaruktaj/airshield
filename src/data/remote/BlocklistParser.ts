import { BlocklistFormat, FilterRuleType } from '@/domain/types/enums';

/**
 * Parses different blocklist formats into domain lists.
 *
 * Supported formats:
 * - Hosts file  (0.0.0.0 domain.com / 127.0.0.1 domain.com)
 * - AdBlock Plus (! ... ||domain.com^ / domain.com##)
 * - AdGuard format
 * - Domain list (one domain per line, # comments)
 * - Dnsmasq format (address=/domain.com/127.0.0.1)
 */
export class BlocklistParser {
  /**
   * Auto-detect the format of a blocklist content string.
   */
  detectFormat(content: string): BlocklistFormat {
    const lines = content.split('\n').slice(0, 100); // Sample first 100 lines
    let hostsScore = 0;
    let adblockScore = 0;
    let domainScore = 0;
    let adguardScore = 0;
    let dnsmasqScore = 0;

    for (const raw of lines) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith('!')) continue;

      // Hosts format: starts with IP address
      if (/^(0\.0\.0\.0|127\.0\.0\.1|::1)\s+/.test(line)) {
        hostsScore += 2;
      }

      // AdBlock Plus format
      if (/^\|\|/.test(line) || line.includes('##') || line.includes('#@#')) {
        adblockScore += 2;
      }
      if (/^!/.test(raw.trim())) {
        adblockScore += 1;
      }

      // AdGuard format (similar to AdBlock but with specific markers)
      if (/^! Title:|^! Last modified:|^! Homepage:/.test(line)) {
        adguardScore += 3;
      }

      // Dnsmasq format
      if (/^address=\/.+\//.test(line)) {
        dnsmasqScore += 2;
      }

      // Domain list: just a domain
      if (/^[a-zA-Z0-9]([a-zA-Z0-9-]*\.)+[a-zA-Z]{2,}$/.test(line)) {
        domainScore += 2;
      }
    }

    const scores = [
      { format: BlocklistFormat.Hosts, score: hostsScore },
      { format: BlocklistFormat.AdGuard, score: adguardScore },
      { format: BlocklistFormat.Dnsmasq, score: dnsmasqScore },
      { format: BlocklistFormat.Domains, score: domainScore },
      // AdBlock as fallback since AdGuard extends it
      { format: BlocklistFormat.AdGuard, score: adblockScore },
    ];

    const best = scores.reduce((a, b) => (a.score > b.score ? a : b));
    return best.score > 0 ? best.format : BlocklistFormat.Domains;
  }

  /**
   * Parse content in hosts file format.
   * Lines like: 0.0.0.0 domain.com  # comment
   */
  parseHostsFormat(content: string): string[] {
    const domains: string[] = [];
    const seen = new Set<string>();

    for (const raw of content.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;

      // Remove inline comments
      const commentIdx = line.indexOf('#');
      const cleaned = commentIdx >= 0 ? line.slice(0, commentIdx).trim() : line;

      // Split by whitespace: IP domain [domain ...]
      const parts = cleaned.split(/\s+/);
      if (parts.length < 2) continue;

      const ip = parts[0];
      if (!['0.0.0.0', '127.0.0.1', '::1', '0'].includes(ip!)) continue;

      for (let i = 1; i < parts.length; i++) {
        const domain = parts[i]!.trim().toLowerCase();
        if (this.isValidDomain(domain) && !seen.has(domain)) {
          seen.add(domain);
          domains.push(domain);
        }
      }
    }

    return domains;
  }

  /**
   * Parse content in AdBlock Plus / AdGuard format.
   * Lines like: ||domain.com^ or domain.com##selector
   */
  parseAdBlockFormat(content: string): string[] {
    const domains: string[] = [];
    const seen = new Set<string>();

    for (const raw of content.split('\n')) {
      const line = raw.trim();
      if (!line) continue;

      // Skip comments and metadata
      if (line.startsWith('!') || line.startsWith('[')) continue;

      // Skip exception rules (@@)
      if (line.startsWith('@@')) continue;

      // Skip element hiding rules without domain blocking
      if (line.includes('##') || line.includes('#@#')) {
        const hashIdx = line.indexOf('##');
        if (hashIdx > 0) {
          const domainPart = line.slice(0, hashIdx).trim();
          if (domainPart && this.isValidDomain(domainPart) && !seen.has(domainPart)) {
            seen.add(domainPart);
            domains.push(domainPart);
          }
        }
        continue;
      }

      // Parse ||domain.com^ pattern
      const pipeMatch = line.match(/^\|\|([a-zA-Z0-9.-]+)\^/);
      if (pipeMatch) {
        const domain = pipeMatch[1]!.toLowerCase();
        if (this.isValidDomain(domain) && !seen.has(domain)) {
          seen.add(domain);
          domains.push(domain);
        }
        continue;
      }

      // Plain domain pattern (e.g. domain.com^)
      const plainMatch = line.match(/^([a-zA-Z0-9.-]+)\^?$/);
      if (plainMatch) {
        const domain = plainMatch[1]!.toLowerCase();
        if (this.isValidDomain(domain) && !seen.has(domain)) {
          seen.add(domain);
          domains.push(domain);
        }
      }
    }

    return domains;
  }

  /**
   * Parse content as a simple domain list.
   * One domain per line, # comments supported.
   */
  parseDomainList(content: string): string[] {
    const domains: string[] = [];
    const seen = new Set<string>();

    for (const raw of content.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#') || line.startsWith('//')) continue;

      // Remove inline comments
      const commentIdx = line.indexOf('#');
      const cleaned = commentIdx >= 0 ? line.slice(0, commentIdx).trim() : line;

      const domain = cleaned.toLowerCase();
      if (this.isValidDomain(domain) && !seen.has(domain)) {
        seen.add(domain);
        domains.push(domain);
      }
    }

    return domains;
  }

  /**
   * Parse content in dnsmasq format.
   * Lines like: address=/domain.com/127.0.0.1
   */
  parseDnsmasqFormat(content: string): string[] {
    const domains: string[] = [];
    const seen = new Set<string>();

    for (const raw of content.split('\n')) {
      const line = raw.trim();
      if (!line || line.startsWith('#')) continue;

      const match = line.match(/^address=\/(.+)\/(?:127\.0\.0\.1|0\.0\.0\.0|::1)?$/);
      if (match) {
        const domain = match[1]!.toLowerCase();
        if (this.isValidDomain(domain) && !seen.has(domain)) {
          seen.add(domain);
          domains.push(domain);
        }
      }
    }

    return domains;
  }

  /**
   * Parse content with auto-detection of format.
   */
  parse(content: string, format?: BlocklistFormat): string[] {
    const detectedFormat = format ?? this.detectFormat(content);

    switch (detectedFormat) {
      case BlocklistFormat.Hosts:
        return this.parseHostsFormat(content);
      case BlocklistFormat.AdGuard:
        return this.parseAdBlockFormat(content);
      case BlocklistFormat.Dnsmasq:
        return this.parseDnsmasqFormat(content);
      case BlocklistFormat.Domains:
        return this.parseDomainList(content);
      default:
        // Fallback: try domain list
        return this.parseDomainList(content);
    }
  }

  // ── Helpers ────────────────────────────────────────────

  private isValidDomain(domain: string): boolean {
    if (!domain || domain.length < 2 || domain.length > 253) return false;
    // Updated to allow leading *. and general wildcard patterns
    return /^((\*|[a-zA-Z0-9]|[a-zA-Z0-9][a-zA-Z0-9-]*[a-zA-Z0-9])\.)*([a-zA-Z0-9]|[a-zA-Z0-9][a-zA-Z0-9-]*[a-zA-Z0-9])$/.test(domain);
  }
}

/** Singleton */
export const blocklistParser = new BlocklistParser();
