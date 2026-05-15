/**
 * Domain validation utilities for AirShield.
 * Provides domain parsing, normalization, and validation.
 */

import { FILTER_RULE_DEFAULTS } from '@/shared/constants/AppConstants';

// ── Regular Expressions ──────────────────────────────────────────────

/** Matches a valid domain label (part between dots) */
const LABEL_REGEX = /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/;

/** Matches a valid full domain name */
const DOMAIN_REGEX =
  /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;

/** Matches wildcard domain patterns like *.example.com */
const WILDCARD_DOMAIN_REGEX =
  /^\*\.([a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)*\.[a-zA-Z]{2,})$/;

// ── Public IP ranges to reject ───────────────────────────────────────

const PRIVATE_IP_RANGES = [
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^127\./,
  /^0\./,
  /^169\.254\./,
];

// ── Validation Functions ─────────────────────────────────────────────

/**
 * Check if a string is a valid domain name.
 *
 * @param domain - The domain string to validate
 * @returns true if the domain is valid
 */
export function isValidDomain(domain: string): boolean {
  if (!domain || typeof domain !== 'string') return false;

  const normalized = domain.trim().toLowerCase();

  // Check total length
  if (normalized.length > FILTER_RULE_DEFAULTS.MAX_DOMAIN_LENGTH) return false;
  if (normalized.length < 1) return false;

  // Check for trailing dot
  if (normalized.endsWith('.')) return false;

  // Check against domain regex
  if (!DOMAIN_REGEX.test(normalized)) return false;

  // Validate individual labels
  const labels = normalized.split('.');
  if (labels.length < 2) return false;

  for (const label of labels) {
    if (label.length > FILTER_RULE_DEFAULTS.MAX_LABEL_LENGTH) return false;
    if (label.length < 1) return false;
    if (!LABEL_REGEX.test(label)) return false;
  }

  // Reject private/local IP addresses
  if (PRIVATE_IP_RANGES.some((range) => range.test(normalized))) return false;

  return true;
}

/**
 * Check if a string is a valid wildcard domain pattern (e.g., *.example.com).
 *
 * @param pattern - The wildcard pattern to validate
 * @returns true if the wildcard pattern is valid
 */
export function isValidWildcardDomain(pattern: string): boolean {
  if (!pattern || typeof pattern !== 'string') return false;
  return WILDCARD_DOMAIN_REGEX.test(pattern.trim().toLowerCase());
}

/**
 * Normalize a domain string: trim, lowercase, remove protocol and path.
 *
 * @param domain - The domain string to normalize
 * @returns The normalized domain string, or empty string if invalid
 */
export function normalizeDomain(domain: string): string {
  if (!domain || typeof domain !== 'string') return '';

  let normalized = domain.trim().toLowerCase();

  // Remove common prefixes
  normalized = normalized.replace(/^(https?:\/\/)/, '');
  normalized = normalized.replace(/^(www\.)/, '');

  // Remove path and query string
  normalized = normalized.split('/')[0] ?? '';
  normalized = normalized.split('?')[0] ?? '';
  normalized = normalized.split(':')[0] ?? '';

  // Remove trailing dot
  normalized = normalized.replace(/\.$/, '');

  return normalized;
}

/**
 * Extract the domain from a URL or domain string.
 *
 * @param input - URL or domain string
 * @returns The extracted domain, or empty string if extraction fails
 */
export function extractDomain(input: string): string {
  if (!input || typeof input !== 'string') return '';

  const normalized = normalizeDomain(input);

  if (isValidDomain(normalized)) return normalized;

  // Try extracting from more complex URLs
  try {
    // Add protocol if missing for URL parsing
    const urlStr = normalized.includes('://') ? normalized : `https://${normalized}`;
    const url = new URL(urlStr);
    const hostname = url.hostname.toLowerCase();

    if (isValidDomain(hostname)) return hostname;
  } catch {
    // URL parsing failed, continue
  }

  return '';
}

/**
 * Check if a domain is a subdomain of another domain.
 *
 * @param domain - The potential subdomain (e.g., "sub.example.com")
 * @param parentDomain - The parent domain (e.g., "example.com")
 * @returns true if domain is a subdomain of parentDomain
 */
export function isSubdomain(domain: string, parentDomain: string): boolean {
  const d = normalizeDomain(domain);
  const p = normalizeDomain(parentDomain);

  if (!d || !p) return false;
  if (d === p) return false; // Same domain is not a subdomain

  return d.endsWith(`.${p}`);
}

/**
 * Get the root domain (eTLD+1) from a domain string.
 * This is a simplified implementation that handles common cases.
 *
 * @param domain - The domain to extract root from
 * @returns The root domain
 *
 * @example
 * getRootDomain('sub.example.com') // 'example.com'
 * getRootDomain('example.co.uk') // 'example.co.uk'
 */
export function getRootDomain(domain: string): string {
  const d = normalizeDomain(domain);
  if (!d) return '';

  const labels = d.split('.');

  // Handle common two-part TLDs
  const twoPartTlds = [
    'co.uk',
    'org.uk',
    'ac.uk',
    'gov.uk',
    'co.jp',
    'or.jp',
    'ne.jp',
    'com.au',
    'net.au',
    'org.au',
    'co.nz',
    'net.nz',
    'co.in',
    'net.in',
    'com.br',
    'com.mx',
    'co.za',
    'co.kr',
    'or.kr',
  ];

  const lastTwoLabels = labels.slice(-2).join('.');
  const lastThreeLabels = labels.slice(-3).join('.');

  if (twoPartTlds.includes(lastTwoLabels) && labels.length >= 3) {
    // e.g., sub.example.co.uk -> example.co.uk
    return lastThreeLabels;
  }

  if (labels.length >= 2) {
    return labels.slice(-2).join('.');
  }

  return d;
}

/**
 * Check if a domain matches a filter pattern (supports wildcards).
 *
 * @param domain - The domain to check
 * @param pattern - The filter pattern (e.g., "*.example.com" or "example.com")
 * @returns true if the domain matches the pattern
 */
export function domainMatchesPattern(domain: string, pattern: string): boolean {
  const d = normalizeDomain(domain);
  const p = pattern.trim().toLowerCase();

  if (!d || !p) return false;

  // Exact match
  if (d === p) return true;

  // Wildcard match
  if (p.startsWith('*.')) {
    const baseDomain = p.slice(2);
    return d === baseDomain || isSubdomain(d, baseDomain);
  }

  // Subdomain catch-all: if pattern is "example.com", match "sub.example.com"
  return isSubdomain(d, p);
}
