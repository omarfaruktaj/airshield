import { IBackupRepository } from '@/domain/repositories/IBackupRepository';
import { Result, err } from '@/domain/types/Result';

/**
 * Use case for exporting all app configuration as a backup.
 * Delegates to the backup repository which collects data from all storage modules.
 */
export class ExportBackupUseCase {
  constructor(private readonly backupRepository: IBackupRepository) {}

  async execute(): Promise<Result<string>> {
    // The backup repository handles collecting and serializing all data internally
    const exportResult = await this.backupRepository.exportBackup();
    if (!exportResult.ok) {
      return err(exportResult.error);
    }

    return exportResult;
  }
}
