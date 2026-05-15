import { BlocklistSource } from '@/domain/entities/BlocklistSource';
import { BlocklistFormat, BlocklistCategory } from '@/domain/types/enums';

describe('BlocklistSource Entity', () => {
  // ── Factory: create() ────────────────────────────────────────────────

  describe('create()', () => {
    it('should create a valid BlocklistSource with required fields', () => {
      const result = BlocklistSource.create({
        id: 'src-1',
        name: 'EasyList',
        url: 'https://easylist.to/easylist/easylist.txt',
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        const source = result.value;
        expect(source.id).toBe('src-1');
        expect(source.name).toBe('EasyList');
        expect(source.url).toBe('https://easylist.to/easylist/easylist.txt');
        expect(source.format).toBe(BlocklistFormat.Domains); // default
        expect(source.lastUpdated).toBeNull(); // default
        expect(source.entryCount).toBe(0); // default
        expect(source.isEnabled).toBe(true); // default
        expect(source.category).toBe(BlocklistCategory.Custom); // default
      }
    });

    it('should create a source with all optional fields', () => {
      const date = new Date('2024-06-15');
      const result = BlocklistSource.create({
        id: 'src-2',
        name: 'StevenBlack Hosts',
        url: 'https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts',
        format: BlocklistFormat.Hosts,
        lastUpdated: date,
        entryCount: 180000,
        isEnabled: false,
        category: BlocklistCategory.Advertising,
      });

      expect(result.ok).toBe(true);
      if (result.ok) {
        const source = result.value;
        expect(source.format).toBe(BlocklistFormat.Hosts);
        expect(source.lastUpdated).toBe(date);
        expect(source.entryCount).toBe(180000);
        expect(source.isEnabled).toBe(false);
        expect(source.category).toBe(BlocklistCategory.Advertising);
      }
    });

    it('should trim name whitespace', () => {
      const result = BlocklistSource.create({
        id: 'src-3',
        name: '  My Blocklist  ',
        url: 'https://example.com/list.txt',
      });

      if (result.ok) {
        expect(result.value.name).toBe('My Blocklist');
      }
    });

    it('should trim url whitespace', () => {
      const result = BlocklistSource.create({
        id: 'src-4',
        name: 'Test',
        url: '  https://example.com/list.txt  ',
      });

      if (result.ok) {
        expect(result.value.url).toBe('https://example.com/list.txt');
      }
    });

    it('should fail on empty name', () => {
      const result = BlocklistSource.create({
        id: 'src-err',
        name: '',
        url: 'https://example.com/list.txt',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on whitespace-only name', () => {
      const result = BlocklistSource.create({
        id: 'src-err2',
        name: '   ',
        url: 'https://example.com/list.txt',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on invalid URL', () => {
      const result = BlocklistSource.create({
        id: 'src-err3',
        name: 'Test',
        url: 'not-a-url',
      });

      expect(result.ok).toBe(false);
    });

    it('should fail on empty URL string', () => {
      const result = BlocklistSource.create({
        id: 'src-err4',
        name: 'Test',
        url: '',
      });

      expect(result.ok).toBe(false);
    });

    it('should accept http URLs', () => {
      const result = BlocklistSource.create({
        id: 'src-http',
        name: 'HTTP Source',
        url: 'http://example.com/list.txt',
      });

      if (result.ok) {
        expect(result.value.url).toBe('http://example.com/list.txt');
      }
    });

    it('should accept ftp URLs', () => {
      const result = BlocklistSource.create({
        id: 'src-ftp',
        name: 'FTP Source',
        url: 'ftp://example.com/list.txt',
      });

      if (result.ok) {
        expect(result.value.url).toBe('ftp://example.com/list.txt');
      }
    });
  });

  // ── Factory: reconstitute() ─────────────────────────────────────────

  describe('reconstitute()', () => {
    it('should create a BlocklistSource from persistence data', () => {
      const date = new Date('2024-05-01');
      const source = BlocklistSource.reconstitute({
        id: 'src-r1',
        name: 'Restored',
        url: 'https://example.com/list.txt',
        format: BlocklistFormat.AdGuard,
        lastUpdated: date,
        entryCount: 5000,
        isEnabled: true,
        category: BlocklistCategory.Tracking,
      });

      expect(source.id).toBe('src-r1');
      expect(source.name).toBe('Restored');
      expect(source.format).toBe(BlocklistFormat.AdGuard);
      expect(source.entryCount).toBe(5000);
    });

    it('should restore with null lastUpdated', () => {
      const source = BlocklistSource.reconstitute({
        id: 'src-r2',
        name: 'Never Fetched',
        url: 'https://example.com/list.txt',
        format: BlocklistFormat.Domains,
        lastUpdated: null,
        entryCount: 0,
        isEnabled: true,
        category: BlocklistCategory.Custom,
      });

      expect(source.lastUpdated).toBeNull();
    });
  });

  // ── Immutability ────────────────────────────────────────────────────

  describe('immutability', () => {
    it('should be frozen after creation', () => {
      const result = BlocklistSource.create({
        id: 'src-imm',
        name: 'Test',
        url: 'https://example.com/list.txt',
      });

      if (result.ok) {
        expect(Object.isFrozen(result.value)).toBe(true);
      }
    });
  });

  // ── withEnabled() ───────────────────────────────────────────────────

  describe('withEnabled()', () => {
    it('should return a new source with toggled enabled state', () => {
      const result = BlocklistSource.create({
        id: 'src-toggle',
        name: 'Test',
        url: 'https://example.com/list.txt',
        isEnabled: true,
      });

      if (result.ok) {
        const source = result.value;
        const disabled = source.withEnabled(false);

        expect(source.isEnabled).toBe(true); // original unchanged
        expect(disabled.isEnabled).toBe(false);
      }
    });

    it('should preserve all other properties when toggling', () => {
      const result = BlocklistSource.create({
        id: 'src-toggle2',
        name: 'Test',
        url: 'https://example.com/list.txt',
        format: BlocklistFormat.Hosts,
        category: BlocklistCategory.Malware,
      });

      if (result.ok) {
        const source = result.value;
        const toggled = source.withEnabled(false);

        expect(toggled.id).toBe(source.id);
        expect(toggled.name).toBe(source.name);
        expect(toggled.url).toBe(source.url);
        expect(toggled.format).toBe(source.format);
        expect(toggled.category).toBe(source.category);
      }
    });
  });

  // ── withUpdate() ────────────────────────────────────────────────────

  describe('withUpdate()', () => {
    it('should return a new source with updated entry count and timestamp', () => {
      const result = BlocklistSource.create({
        id: 'src-update',
        name: 'Test',
        url: 'https://example.com/list.txt',
        entryCount: 0,
      });

      if (result.ok) {
        const source = result.value;
        const updated = source.withUpdate(5000);

        expect(source.entryCount).toBe(0); // original unchanged
        expect(updated.entryCount).toBe(5000);
        expect(updated.lastUpdated).not.toBeNull();
        expect(updated.lastUpdated).toBeInstanceOf(Date);
      }
    });

    it('should preserve other properties when updating', () => {
      const result = BlocklistSource.create({
        id: 'src-update2',
        name: 'Test',
        url: 'https://example.com/list.txt',
        format: BlocklistFormat.AdGuard,
        category: BlocklistCategory.Advertising,
        isEnabled: false,
      });

      if (result.ok) {
        const source = result.value;
        const updated = source.withUpdate(999);

        expect(updated.id).toBe(source.id);
        expect(updated.name).toBe(source.name);
        expect(updated.url).toBe(source.url);
        expect(updated.format).toBe(source.format);
        expect(updated.isEnabled).toBe(source.isEnabled);
        expect(updated.category).toBe(source.category);
      }
    });
  });

  // ── Computed Getters ────────────────────────────────────────────────

  describe('computed getters', () => {
    describe('hasBeenFetched', () => {
      it('should return false when never fetched', () => {
        const result = BlocklistSource.create({
          id: 'src-new',
          name: 'Test',
          url: 'https://example.com/list.txt',
        });

        if (result.ok) {
          expect(result.value.hasBeenFetched).toBe(false);
        }
      });

      it('should return true after update', () => {
        const result = BlocklistSource.create({
          id: 'src-fetched',
          name: 'Test',
          url: 'https://example.com/list.txt',
        });

        if (result.ok) {
          const updated = result.value.withUpdate(100);
          expect(updated.hasBeenFetched).toBe(true);
        }
      });
    });

    describe('isStale', () => {
      it('should return true when never fetched', () => {
        const result = BlocklistSource.create({
          id: 'src-stale',
          name: 'Test',
          url: 'https://example.com/list.txt',
        });

        if (result.ok) {
          expect(result.value.isStale).toBe(true);
        }
      });

      it('should return false for recently fetched source', () => {
        const result = BlocklistSource.create({
          id: 'src-fresh',
          name: 'Test',
          url: 'https://example.com/list.txt',
          lastUpdated: new Date(),
        });

        if (result.ok) {
          expect(result.value.isStale).toBe(false);
        }
      });

      it('should return true for source fetched >24h ago', () => {
        const oldDate = new Date(Date.now() - 25 * 60 * 60 * 1000); // 25 hours ago
        const source = BlocklistSource.reconstitute({
          id: 'src-old',
          name: 'Test',
          url: 'https://example.com/list.txt',
          format: BlocklistFormat.Domains,
          lastUpdated: oldDate,
          entryCount: 100,
          isEnabled: true,
          category: BlocklistCategory.Custom,
        });

        expect(source.isStale).toBe(true);
      });
    });
  });
});
