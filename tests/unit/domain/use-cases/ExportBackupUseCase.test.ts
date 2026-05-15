import { ExportBackupUseCase } from '@/domain/use-cases/ExportBackupUseCase';
import { ok, err, StorageError, Result } from '@/domain/types/Result';
import {
  IBackupRepository,
  BackupData,
  BackupMetadata,
} from '@/domain/repositories/IBackupRepository';

/**
 * Mock implementation of IBackupRepository for ExportBackupUseCase tests.
 */
class MockBackupRepository implements IBackupRepository {
  private _backupJson: string | null = '{"version":1}';
  private _shouldFail = false;

  setBackupJson(json: string): void {
    this._backupJson = json;
  }

  setShouldFail(value: boolean): void {
    this._shouldFail = value;
  }

  async exportBackup(): Promise<Result<string>> {
    if (this._shouldFail) return err(new StorageError('Export failed'));
    return ok(this._backupJson ?? '{}');
  }

  async importBackup(json: string): Promise<Result<BackupData>> {
    return ok({} as BackupData);
  }

  async getBackupMetadata(json: string): Promise<Result<BackupMetadata>> {
    return ok({} as BackupMetadata);
  }

  async validateBackup(json: string): Promise<Result<boolean>> {
    return ok(true);
  }
}

describe('ExportBackupUseCase', () => {
  let useCase: ExportBackupUseCase;
  let mockRepo: MockBackupRepository;

  beforeEach(() => {
    mockRepo = new MockBackupRepository();
    useCase = new ExportBackupUseCase(mockRepo as any);
  });

  // ── Happy Path ───────────────────────────────────────────────────────

  describe('successful export', () => {
    it('should return the backup JSON string', async () => {
      mockRepo.setBackupJson('{"version":1,"filterRules":[]}');

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.value).toBe('{"version":1,"filterRules":[]}');
      }
    });

    it('should delegate to backup repository exportBackup', async () => {
      mockRepo.setBackupJson('{"version":1}');

      const result = await useCase.execute();

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(typeof result.value).toBe('string');
      }
    });
  });

  // ── Error Cases ──────────────────────────────────────────────────────

  describe('error handling', () => {
    it('should return error when export fails', async () => {
      mockRepo.setShouldFail(true);

      const result = await useCase.execute();

      expect(result.ok).toBe(false);
    });
  });
});
