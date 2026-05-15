/**
 * ServiceContainer - Central Dependency Injection container for AirShield.
 *
 * Implements lazy initialization with singleton repositories and transient use cases.
 * All dependencies are created on first access and cached for subsequent requests.
 *
 * This container is the bridge between domain interfaces and data implementations:
 * - Repository interfaces come from the domain layer (src/domain/repositories/)
 * - Repository implementations come from the data layer (src/data/repositories/)
 * - Use case classes come from the domain layer (src/domain/use-cases/)
 *
 * Thread Safety: While React Native's JavaScript is single-threaded, the lazy
 * singleton pattern here is safe for concurrent access. Each repository is
 * checked for null before creation, which in the JS single-threaded model
 * guarantees atomicity.
 */

// ── Domain Repository Interfaces ─────────────────────────────────────
import { IVpnRepository } from '@/domain/repositories/IVpnRepository';
import { IFilterRuleRepository } from '@/domain/repositories/IFilterRuleRepository';
import { IBlocklistRepository } from '@/domain/repositories/IBlocklistRepository';
import { IStatsRepository } from '@/domain/repositories/IStatsRepository';
import { IAppProfileRepository } from '@/domain/repositories/IAppProfileRepository';
import { IScheduleRepository } from '@/domain/repositories/IScheduleRepository';
import { IBackupRepository } from '@/domain/repositories/IBackupRepository';

// ── Domain Use Cases ─────────────────────────────────────────────────
import { StartVpnUseCase } from '@/domain/use-cases/StartVpnUseCase';
import { StopVpnUseCase } from '@/domain/use-cases/StopVpnUseCase';
import { AddFilterRuleUseCase } from '@/domain/use-cases/AddFilterRuleUseCase';
import { RemoveFilterRuleUseCase } from '@/domain/use-cases/RemoveFilterRuleUseCase';
import { UpdateBlocklistUseCase } from '@/domain/use-cases/UpdateBlocklistUseCase';
import { GetStatsUseCase } from '@/domain/use-cases/GetStatsUseCase';
import { GetStatsHistoryUseCase } from '@/domain/use-cases/GetStatsHistoryUseCase';
import { UpdateAppProfileUseCase } from '@/domain/use-cases/UpdateAppProfileUseCase';
import { CreateScheduleUseCase } from '@/domain/use-cases/CreateScheduleUseCase';
import { ExportBackupUseCase } from '@/domain/use-cases/ExportBackupUseCase';
import { ImportBackupUseCase } from '@/domain/use-cases/ImportBackupUseCase';
import { ToggleDnsEncryptionUseCase } from '@/domain/use-cases/ToggleDnsEncryptionUseCase';
import { BuildVpnConfigUseCase } from '@/domain/use-cases/BuildVpnConfigUseCase';
import { UpdateBlocklistsUseCase } from '@/domain/use-cases/UpdateBlocklistsUseCase';

// ── Data Repository Implementations ──────────────────────────────────
import { VpnRepository } from '@/data/repositories/VpnRepository';
import { FilterRuleRepository } from '@/data/repositories/FilterRuleRepository';
import { BlocklistRepository } from '@/data/repositories/BlocklistRepository';
import { StatsRepository } from '@/data/repositories/StatsRepository';
import { AppProfileRepository } from '@/data/repositories/AppProfileRepository';
import { ScheduleRepository } from '@/data/repositories/ScheduleRepository';
import { BackupRepository } from '@/data/repositories/BackupRepository';

// ── Service Container ────────────────────────────────────────────────

/**
 * Central DI container that creates and manages all service instances.
 *
 * - Repositories are singletons (created once, reused)
 * - Use cases are transient (new instance per request)
 * - All creation is lazy (nothing is created until requested)
 */
export class ServiceContainer {
  // Singleton cache for repositories
  private vpnRepo: IVpnRepository | null = null;
  private filterRuleRepo: IFilterRuleRepository | null = null;
  private blocklistRepo: IBlocklistRepository | null = null;
  private statsRepo: IStatsRepository | null = null;
  private appProfileRepo: IAppProfileRepository | null = null;
  private scheduleRepo: IScheduleRepository | null = null;
  private backupRepo: IBackupRepository | null = null;

  // ── Repository Accessors (Singleton) ─────────────────────────────

  getVpnRepository(): IVpnRepository {
    if (!this.vpnRepo) {
      this.vpnRepo = new VpnRepository();
    }
    return this.vpnRepo;
  }

  getFilterRuleRepository(): IFilterRuleRepository {
    if (!this.filterRuleRepo) {
      this.filterRuleRepo = new FilterRuleRepository();
    }
    return this.filterRuleRepo;
  }

  getBlocklistRepository(): IBlocklistRepository {
    if (!this.blocklistRepo) {
      this.blocklistRepo = new BlocklistRepository();
    }
    return this.blocklistRepo;
  }

  getStatsRepository(): IStatsRepository {
    if (!this.statsRepo) {
      this.statsRepo = new StatsRepository();
    }
    return this.statsRepo;
  }

  getAppProfileRepository(): IAppProfileRepository {
    if (!this.appProfileRepo) {
      this.appProfileRepo = new AppProfileRepository();
    }
    return this.appProfileRepo;
  }

  getScheduleRepository(): IScheduleRepository {
    if (!this.scheduleRepo) {
      this.scheduleRepo = new ScheduleRepository();
    }
    return this.scheduleRepo;
  }

  getBackupRepository(): IBackupRepository {
    if (!this.backupRepo) {
      this.backupRepo = new BackupRepository();
    }
    return this.backupRepo;
  }

  // ── Use Case Accessors (Transient) ───────────────────────────────
  // Use cases are created fresh each time they are requested,
  // ensuring they always have the latest repository state.

  getStartVpnUseCase(): StartVpnUseCase {
    return new StartVpnUseCase(this.getVpnRepository());
  }

  getStopVpnUseCase(): StopVpnUseCase {
    return new StopVpnUseCase(this.getVpnRepository());
  }

  getAddFilterRuleUseCase(): AddFilterRuleUseCase {
    return new AddFilterRuleUseCase(this.getFilterRuleRepository(), this.getVpnRepository());
  }

  getRemoveFilterRuleUseCase(): RemoveFilterRuleUseCase {
    return new RemoveFilterRuleUseCase(this.getFilterRuleRepository(), this.getVpnRepository());
  }

  getUpdateBlocklistUseCase(): UpdateBlocklistUseCase {
    return new UpdateBlocklistUseCase(
      this.getBlocklistRepository(),
      this.getFilterRuleRepository(),
      this.getVpnRepository(),
    );
  }

  getGetStatsUseCase(): GetStatsUseCase {
    return new GetStatsUseCase(this.getStatsRepository(), this.getVpnRepository());
  }

  getGetStatsHistoryUseCase(): GetStatsHistoryUseCase {
    return new GetStatsHistoryUseCase(this.getStatsRepository());
  }

  getUpdateAppProfileUseCase(): UpdateAppProfileUseCase {
    return new UpdateAppProfileUseCase(
      this.getAppProfileRepository(),
      this.getVpnRepository(),
      this.getBuildVpnConfigUseCase(),
    );
  }

  getUpdateBlocklistsUseCase(): UpdateBlocklistsUseCase {
    return new UpdateBlocklistsUseCase(
      this.getBlocklistRepository(),
      this.getVpnRepository(),
      this.getBuildVpnConfigUseCase(),
    );
  }

  getCreateScheduleUseCase(): CreateScheduleUseCase {
    return new CreateScheduleUseCase(this.getScheduleRepository());
  }

  getExportBackupUseCase(): ExportBackupUseCase {
    return new ExportBackupUseCase(this.getBackupRepository());
  }

  getImportBackupUseCase(): ImportBackupUseCase {
    return new ImportBackupUseCase(
      this.getBackupRepository(),
      this.getFilterRuleRepository(),
      this.getBlocklistRepository(),
      this.getAppProfileRepository(),
      this.getScheduleRepository(),
    );
  }

  getToggleDnsEncryptionUseCase(): ToggleDnsEncryptionUseCase {
    return new ToggleDnsEncryptionUseCase(this.getVpnRepository());
  }

  getBuildVpnConfigUseCase(): BuildVpnConfigUseCase {
    return new BuildVpnConfigUseCase(
      this.getFilterRuleRepository(),
      this.getAppProfileRepository(),
    );
  }

  /**
   * Perform initial setup for all services (e.g. seeding defaults).
   * Should be called once during app startup.
   */
  async initializeServices(): Promise<void> {
    await this.getBlocklistRepository().initializeDefaultBlocklists();
  }

  // ── Utility ──────────────────────────────────────────────────────

  /**
   * Reset all cached repository instances. Useful for testing or logout.
   */
  resetCache(): void {
    this.vpnRepo = null;
    this.filterRuleRepo = null;
    this.blocklistRepo = null;
    this.statsRepo = null;
    this.appProfileRepo = null;
    this.scheduleRepo = null;
    this.backupRepo = null;
  }
}

// ── Singleton Container Instance ─────────────────────────────────────

let containerInstance: ServiceContainer | null = null;

/**
 * Get or create the global ServiceContainer instance.
 *
 * @returns The global ServiceContainer
 */
export function getServiceContainer(): ServiceContainer {
  if (!containerInstance) {
    containerInstance = new ServiceContainer();
  }
  return containerInstance;
}

/**
 * Reset the global container instance. Primarily for testing.
 */
export function resetServiceContainer(): void {
  if (containerInstance) {
    containerInstance.resetCache();
  }
  containerInstance = null;
}
