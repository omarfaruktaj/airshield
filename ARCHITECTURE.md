# AirShield Architecture

This document provides a detailed overview of AirShield's architecture, design decisions, and data flow.

## Table of Contents

- [Overview](#overview)
- [Clean Architecture Layers](#clean-architecture-layers)
- [Domain Layer](#domain-layer)
- [Data Layer](#data-layer)
- [Presentation Layer](#presentation-layer)
- [Infrastructure Layer](#infrastructure-layer)
- [Native Modules](#native-modules)
- [Data Flow](#data-flow)
- [Error Handling](#error-handling)
- [State Management](#state-management)
- [Testing Strategy](#testing-strategy)

## Overview

AirShield implements **Clean Architecture** with strict dependency rules:

- **Domain** has zero external dependencies (pure TypeScript)
- **Data** implements domain interfaces and depends on domain
- **Presentation** depends on domain interfaces and data implementations
- **Infrastructure** provides cross-cutting concerns (DI, i18n, monitoring)

Dependency flow: `Presentation → Domain ← Data`, `Presentation → Data`

```
┌────────────────────────────────────────────────────────────────┐
│                        Presentation                            │
│   Screens → Hooks → ViewModels (Zustand)                      │
│   ↓ uses domain interfaces, data implementations               │
├────────────────────────────────────────────────────────────────┤
│                          Domain                                │
│   Entities (immutable) → Use Cases → Repository Interfaces     │
│   ↑ no external deps, pure TypeScript                          │
├────────────────────────────────────────────────────────────────┤
│                           Data                                 │
│   Repository Implems → Storage (MMKV) → API (Axios)            │
│   ↓ implements domain interfaces                               │
├────────────────────────────────────────────────────────────────┤
│                     Infrastructure                              │
│   DI Container → i18n → Sentry → Analytics                    │
└────────────────────────────────────────────────────────────────┘
```

## Clean Architecture Layers

### Domain Layer (`src/domain/`)

The core of the application. Pure TypeScript with zero framework dependencies.

**Entities** — Immutable value objects with factory methods:

| Entity | Purpose |
|--------|---------|
| `FilterRule` | A single ad/tracker blocking rule |
| `BlocklistSource` | External blocklist source configuration |
| `VpnStats` | VPN statistics snapshot |
| `VpnConfig` | VPN tunnel configuration |
| `AppProfile` | Per-app VPN settings |
| `ScheduleRule` | Scheduled VPN enable/disable |
| `BlockedRequest` | Record of a blocked DNS request |
| `ThemeConfig` | Theme preferences |

**Entity Design Pattern:**
```typescript
export class FilterRule {
  // Private constructor — can't use `new` directly
  private constructor(props: ...) { Object.freeze(this); }

  // Factory for new instances (with validation)
  public static create(props: ...): FilterRule { ... }

  // Factory for reconstituting from storage (no validation)
  public static reconstitute(props: ...): FilterRule { ... }

  // Immutable update methods
  public withActiveState(isActive: boolean): FilterRule { ... }
}
```

**Use Cases** — Application business logic:

| Use Case | Purpose |
|----------|---------|
| `StartVpnUseCase` | Validate config → check permission → start VPN |
| `StopVpnUseCase` | Stop VPN and clean up |
| `UpdateBlocklistUseCase` | Fetch → parse → cache → apply blocklist |
| `AddFilterRuleUseCase` | Validate → deduplicate → add rule |
| `RemoveFilterRuleUseCase` | Remove rule and update VPN |
| `ExportBackupUseCase` | Collect all settings → serialize to JSON |
| `ImportBackupUseCase` | Validate JSON → restore all settings |

**Repository Interfaces** — Contracts that the data layer implements:

| Interface | Purpose |
|-----------|---------|
| `IVpnRepository` | VPN lifecycle (start, stop, state, permissions) |
| `IBlocklistRepository` | Blocklist CRUD and fetching |
| `IFilterRuleRepository` | Filter rule CRUD and import/export |
| `IAppProfileRepository` | Per-app profile management |
| `IScheduleRepository` | Schedule rule CRUD |
| `IStatsRepository` | Stats queries and aggregation |
| `IBackupRepository` | Backup export/import/validation |

### Data Layer (`src/data/`)

Implements domain repository interfaces using concrete storage and networking.

**Local Storage** (`src/data/local/`):

| Module | Storage | Purpose |
|--------|---------|---------|
| `MmkvStorage` | MMKV | Typed key-value store (string, bool, number, object) |
| `FilterRuleStorage` | MMKV | Filter rules with source index |
| `BlocklistCache` | MMKV | Cached blocklist content with ETag |
| `StatsStorage` | MMKV | Blocked request history with time-series index |
| `ScheduleStorage` | MMKV | Schedule rules |
| `AppProfileStorage` | MMKV | Per-app profiles with bundleId lookup |
| `SecureStorage` | expo-secure-store | Sensitive data (VPN creds, DoH keys) |

**Remote APIs** (`src/data/remote/`):

| Module | Purpose |
|--------|---------|
| `BlocklistApi` | Axios-based blocklist fetcher with retry, ETag, timeout |
| `BlocklistParser` | Multi-format parser (Hosts, AdBlock, Domains, Dnsmasq) |

**DTOs** (`src/data/dto/`):

Data transfer objects that map between entity and storage formats:
- `FilterRuleDto` — Date → ms timestamp
- `VpnStatsDto` — Native event data → VpnStats
- `BlocklistSourceDto` — Entity ↔ storage
- `BackupDto` — Backup JSON schema with validation

**Repository Implementations** (`src/data/repositories/`):

All implementations return `Result<T, DomainError>` matching the domain pattern.

### Presentation Layer (`src/presentation/`)

**ViewModels** (Zustand stores):

| Store | State | Actions |
|-------|-------|---------|
| `useVpnStore` | VPN state, config, connection status | start, stop, toggle, updateConfig |
| `useStatsStore` | Current stats, history, top domains | fetch, aggregate |
| `useDashboardStore` | Time range, metric selection, refresh | setRange, refresh |
| `useBlocklistStore` | Sources, update status | fetch, add, remove, toggle, updateAll |
| `useFilterRuleStore` | Custom rules, whitelist, blacklist | add, remove, toggle, import, export |
| `useAppProfileStore` | App list, profiles | protect, bypass, setProfile |
| `useScheduleStore` | Schedule rules | create, toggle, delete |
| `useSettingsStore` | Theme, DNS, preferences | setTheme, setDns |
| `useAnalyticsStore` | Analytics events | track, flush |

**Hooks**:

| Hook | Purpose |
|------|---------|
| `useVpnControl` | VPN start/stop with permission handling |
| `useLiveStats` | Real-time stats subscription |
| `useOnboarding` | Onboarding flow state |
| `useBlocklists` | Unified blocklist + filter rule interface |
| `useAppProfiles` | Per-app profile management |
| `useSchedules` | Schedule management |
| `useSettings` | Settings management |
| `useAnalytics` | Analytics tracking |

**UI Components** (shadcn/ui-inspired):

Card, Badge, Button, Switch, SearchBar, ToggleChip, EmptyState, LoadingSkeleton, Modal, SectionHeader, ListItem, ProgressBar, DomainListEditor, VpnToggle, ShieldIcon, StatsCounter, MiniChart, TrafficGraph

**Theme System**:

Three themes: Light, Dark, OLED — with semantic color tokens.

### Infrastructure Layer (`src/infrastructure/`)

| Module | Purpose |
|--------|---------|
| `di/ServiceContainer` | Simple service locator / DI container |
| `di/DataLayerInit` | Wires data repositories to DI container |
| `i18n` | i18next internationalization (English) |
| `monitoring/SentryService` | Sentry integration for error tracking |
| `monitoring/CrashReporter` | Crash reporting wrapper |
| `analytics/AnalyticsService` | Custom analytics events |
| `VpnProvider` | React context for VPN state |
| `QueryClientProvider` | TanStack Query provider |

## Native Modules

### expo-vpn-local

Custom Expo module implementing the platform-specific VPN tunnel:

**Android (Kotlin):**
- `VpnLocalModule` — Expo module API bridge
- `VpnLocalService` — Android VpnService implementation
- `DnsProxy` — Local DNS proxy that intercepts and filters queries
- `DomainBlocklist` — In-memory domain blocklist with fast lookup

**iOS (Swift):**
- `VpnLocalModule` — Expo module API bridge
- `PacketTunnelProvider` — Network Extension packet tunnel
- `DnsProxy` — DNS proxy implementation
- `DomainBlocklist` — In-memory domain blocklist

## Data Flow

### VPN Start Flow

```
User taps "Start Protection"
  → useVpnControl hook
    → StartVpnUseCase.execute(config)
      → Validate config (dnsServers, allowedApps/disallowedApps)
      → IVpnRepository.isActive() → check if already running
      → IVpnRepository.requestPermission() → system VPN dialog
      → IVpnRepository.startVpn(config)
        → expo-vpn-local native module
          → Android: VpnService.start()
          → iOS: PacketTunnelProvider.start()
      → IVpnRepository.getState() → verify connected
    → ok(VpnState.Connected)
  → useVpnStore.setVpnState(Connected)
  → UI updates: ShieldIcon green, stats start flowing
```

### Blocklist Update Flow

```
User taps "Update All"
  → useBlocklistStore.updateAll()
    → UpdateBlocklistUseCase.execute()
      → IBlocklistRepository.updateAllEnabled()
        → For each enabled source:
          → BlocklistApi.fetch(url, etag) → HTTP GET
          → BlocklistParser.parse(content, format)
          → BlocklistCache.set(sourceId, content, etag)
      → For each updated source:
        → IBlocklistRepository.fetchBlocklist(sourceId)
        → IFilterRuleRepository.removeRulesBySource(sourceName)
        → IFilterRuleRepository.importRules(sourceName, domains, Block)
      → If VPN active:
        → IFilterRuleRepository.getRules() → active block domains
        → IVpnRepository.updateConfig(config) → update tunnel
    → ok(updatedSources)
```

### Backup/Restore Flow

```
Export:
  → ExportBackupUseCase.execute()
    → BackupRepository.exportBackup()
      → FilterRuleStorage.exportRules()
      → ScheduleStorage.getSchedules()
      → AppProfileStorage.getAllProfiles()
      → MmkvStorage.getObject(vpnConfig, themeConfig)
      → Validate with BackupDto schema
      → ok(JSON.stringify(backupData))

Import:
  → ImportBackupUseCase.execute(json)
    → BackupRepository.importBackup(json)
      → JSON.parse → validateBackupDto()
      → FilterRuleStorage.clearAll() + importRules()
      → ScheduleStorage.clearAll() + saveSchedule()
      → AppProfileStorage.clearAll() + saveProfile()
      → MmkvStorage.setObject(vpnConfig, themeConfig)
      → BlocklistCache.clearCache()
      → ok(backupData)
```

## Error Handling

All domain and data layer operations return `Result<T, DomainError>`:

```typescript
type Result<T, E = DomainError> =
  | { ok: true; value: T }
  | { ok: false; error: E };

// Error hierarchy
DomainError (base)
  ├── ValidationError   — Invalid input data
  ├── PermissionError   — VPN permission denied
  ├── NetworkError      — API fetch failed
  └── StorageError      — MMKV read/write failed
```

Benefits:
- No try/catch in business logic
- Type-safe error handling
- Clear separation of error types
- Easy to test (just check `result.ok`)

## State Management

- **Zustand** for client-side UI state (VPN toggle, filter mode, search)
- **TanStack Query** for server state (blocklist fetches, stats queries)
- **MMKV** for persisted state (settings, rules, schedules)
- **Native events** for real-time data (VPN state, blocked requests, stats)

## Testing Strategy

### Unit Tests
- **Entities**: Creation, validation, immutability, factory methods
- **Use Cases**: Business logic with mock repositories
- **Parsers**: Multi-format blocklist parsing, edge cases
- **Storage**: Typed get/set, serialization, caching
- **Helpers**: Domain validation, time formatting

### Integration Tests
- **Blocklist workflow**: Fetch → Parse → Cache → Apply
- **Filter rule workflow**: Add → Toggle → Remove → Export
- **Backup/Restore**: Export → Import round-trip

### E2E Tests (Maestro)
- **Onboarding**: App launch → complete onboarding → dashboard
- **VPN Toggle**: Start → verify active → stop → verify inactive
- **Add Rule**: Add custom domain → verify in list
- **Settings**: Navigate → toggle theme → verify change

### CI/CD
- **CI Pipeline**: Lint → TypeCheck → Unit Tests → Integration Tests
- **Release Pipeline**: Test → Build (EAS) → Submit → Upload Sourcemaps
