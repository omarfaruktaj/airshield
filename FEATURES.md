# AirShield — Complete Feature List

> **Version:** 1.0.0  
> **Platform:** Android & iOS (Expo SDK 55 / React Native 0.76+)  
> **Architecture:** Clean Architecture — Presentation → Domain → Data  
> **Last Updated:** 2026-05-12

---

## Table of Contents

1. [Core VPN & Ad Blocking](#1-core-vpn--ad-blocking)
2. [Blocklist Management](#2-blocklist-management)
3. [Real-Time Traffic Dashboard](#3-real-time-traffic-dashboard)
4. [Per-App VPN Control](#4-per-app-vpn-control)
5. [Domain Whitelist & Blacklist](#5-domain-whitelist--blacklist)
6. [DNS Encryption & Privacy](#6-dns-encryption--privacy)
7. [Battery & Performance Optimization](#7-battery--performance-optimization)
8. [Scheduled Protection](#8-scheduled-protection)
9. [Detailed Analytics & Charts](#9-detailed-analytics--charts)
10. [Home Screen Widget](#10-home-screen-widget)
11. [Dark Mode & Professional Themes](#11-dark-mode--professional-themes)
12. [Onboarding & Setup Wizard](#12-onboarding--setup-wizard)
13. [Backup & Restore](#13-backup--restore)
14. [Smart Notifications](#14-smart-notifications)
15. [Local-Only Architecture & Privacy](#15-local-only-architecture--privacy)
16. [Screens & Navigation](#screens--navigation)
17. [UI Component Library](#ui-component-library)
18. [State Management](#state-management)
19. [Data Layer](#data-layer)
20. [Native VPN Module](#native-vpn-module)
21. [Testing](#testing)
22. [CI/CD & DevOps](#cicd--devops)
23. [Security Measures](#security-measures)
24. [Accessibility](#accessibility)

---

## 1. Core VPN & Ad Blocking

On-device DNS filtering that blocks ads, trackers, and malicious domains system-wide without routing traffic through external servers.

| Sub-Feature | Description |
|-------------|-------------|
| **Local VPN Tunnel** | Creates a virtual private network interface on the device using Android `VpnService` and iOS `NEPacketTunnelProvider` |
| **DNS Interception** | All DNS queries from every app and browser are intercepted at the VPN layer |
| **On-Device Filtering** | Blocked domains return `0.0.0.0` (A record) or `NXDOMAIN`; allowed domains are forwarded to the configured DNS server |
| **Trie-Based Lookup** | Domain blocklist stored in a reverse-label trie for O(1) lookup with wildcard pattern support (`*.example.com`) |
| **Zero External Routing** | Traffic never leaves the device — the VPN is a local loopback that only filters DNS, not actual data traffic |
| **VPN Permission Flow** | Proper system dialog handling for VPN permission on both platforms |
| **One-Tap Toggle** | Large animated VPN toggle button on the dashboard to start/stop protection instantly |
| **Connection States** | Visual feedback for Connected (green pulse), Connecting (yellow animation), Disconnected (gray), Error (red) |
| **Auto-Start on Boot** | Optional setting to automatically enable VPN when the device starts |
| **Production Mock Guard** | Runtime check prevents dev-mock module from being used in production builds |

---

## 2. Blocklist Management

Choose from popular curated lists and add custom sources for comprehensive ad and tracker blocking.

| Sub-Feature | Description |
|-------------|-------------|
| **10 Predefined Blocklists** | EasyList, EasyPrivacy, AdGuard Base, StevenBlack Hosts, OISD Full, HaGeZi Multi PRO++, AdGuard Tracking, AdGuard Social Media, Phishing Army, Gambling Blocklist |
| **5 Categories** | Ads, Trackers, Malware, Social, Gambling — each blocklist tagged with its category |
| **3 Supported Formats** | Hosts file, AdBlock Plus, Domain list — auto-detected during parsing; also Dnsmasq format |
| **Custom Blocklist Sources** | Add any URL as a custom blocklist source with name, format selection, and preview/test before saving |
| **Remote Fetching** | Blocklists fetched via Axios with 30-second timeout, 3x retry, and ETag-based conditional requests |
| **Local Caching** | Downloaded blocklists cached in MMKV with content hash verification and max-age validation |
| **Enable/Disable Per Source** | Toggle individual blocklists on/off without deleting them |
| **Update All** | One-tap button to update all enabled blocklists simultaneously |
| **Auto-Update** | Configurable automatic blocklist refresh every 24 hours using TanStack Query stale-while-revalidate |
| **Entry Count Display** | Each source shows the number of active filter entries and last-updated timestamp |
| **Force Update** | Individual blocklist detail screen allows forcing a fresh download |
| **Remove with Confirmation** | Delete blocklist sources with a destructive confirmation dialog |
| **Sample Entries Preview** | Blocklist detail screen shows a preview of domains from the list |

---

## 3. Real-Time Traffic Dashboard

Live view of blocked requests, data saved, active connections, and blocking rate — all streamed from the native VPN module.

| Sub-Feature | Description |
|-------------|-------------|
| **Live Blocked Count** | Real-time counter of total blocked requests, updated every second from native module stats events |
| **Data Saved** | Running total of bandwidth saved by blocking ad/tracker responses |
| **Active Connections** | Number of currently active network connections being monitored |
| **Blocking Rate** | Percentage of all DNS requests that were blocked (blocked ÷ total × 100) |
| **Blocked Per Second** | Current rate of blocked requests per second |
| **Traffic Graph** | SVG-based dual-line chart showing blocked vs allowed traffic over time |
| **Top 5 Blocked Domains** | Ranked list of the most frequently blocked domains with color-coded badges |
| **Quick Actions** | One-tap shortcuts to add a custom rule or toggle DNS encryption |
| **Pull-to-Refresh** | Manual data refresh gesture support |
| **VPN Status Banner** | Prominent banner showing current VPN state with animated shield icon |
| **Start Protection CTA** | When VPN is off, a prominent call-to-action button to start protection |
| **Connecting Animation** | Animated loading state while VPN is establishing connection |
| **Development Mode Banner** | Warning banner when running with simulated VPN data in development |

---

## 4. Per-App VPN Control

Whitelist or blacklist specific apps to bypass the VPN or apply different filtering profiles.

| Sub-Feature | Description |
|-------------|-------------|
| **Installed Apps List** | Lists all installed applications via native module `getInstalledApps()` with app name, bundle ID, and icon |
| **Protect/Bypass Toggle** | Per-app toggle to either route through VPN (protected) or bypass VPN (unprotected) |
| **3 Filter Profiles** | Default (use global blocklists), Strict (additional aggressive blocking), None (bypass all filtering) |
| **Filter Chips** | Quick filters: All / Protected / Bypassed to narrow the app list |
| **Batch Actions** | Protect All / Bypass None buttons for bulk configuration |
| **App Search** | Search bar to quickly find specific apps by name or bundle ID |
| **Per-App Stats** | Dashboard and analytics show per-app breakdown of blocked requests |
| **Native Bridge** | Android uses app UID via `VpnService.Builder.addAllowedApplication()`; iOS uses bundle ID via `NEVPNManager` |
| **VPN Restart on Change** | Changing per-app settings automatically restarts the VPN with updated configuration |

---

## 5. Domain Whitelist & Blacklist

Quickly add domains to allow or block with a text-based rules editor and import/export.

| Sub-Feature | Description |
|-------------|-------------|
| **Custom Block Rules** | Add specific domains to the blacklist; they will be blocked regardless of blocklist settings |
| **Custom Allow Rules** | Add specific domains to the whitelist; they will be allowed even if a blocklist contains them |
| **Domain Validation** | All domain inputs validated against RFC 1035 rules (max 253 chars, max 63 chars per label, valid characters) |
| **Domain Normalization** | Automatic lowercasing and trailing dot removal for consistent matching |
| **Swipe-to-Delete** | Swipe left on any domain rule to delete it |
| **Bulk Import** | Paste multiple domains (one per line) to import in bulk |
| **Export Rules** | Export all custom rules as a text file for backup or sharing |
| **Source Tracking** | Each rule tracks its origin (custom, blocklist name) for traceability |
| **Toggle Active/Inactive** | Temporarily disable a rule without deleting it |
| **Edit Existing Rules** | Modify domain, type (block/allow), or active status of any rule |
| **Duplicate Detection** | Prevents adding the same domain twice |
| **Maximum 5,000 Rules** | Configurable limit on custom filter rules to maintain performance |

---

## 6. DNS Encryption & Privacy

Encrypt all DNS queries to prevent ISP surveillance and DNS spoofing attacks.

| Sub-Feature | Description |
|-------------|-------------|
| **DNS-over-HTTPS (DoH)** | RFC 8484 compliant DoH with support for Cloudflare, Google, and Quad9 endpoints |
| **DNS-over-QUIC (DoQ)** | Support for DoQ protocol for lower-latency encrypted DNS |
| **5 DNS Providers** | Cloudflare (1.1.1.1), Google (8.8.8.8), Quad9 (9.9.9.9), AdGuard DNS (94.140.14.14), NextDNS (45.90.28.0) |
| **One-Tap Toggle** | Dashboard quick action to enable/disable DNS encryption |
| **VPN Config Update** | Toggling DNS encryption updates the running VPN configuration and restarts if active |
| **Credentials in SecureStore** | DoH/DoQ credentials stored in `expo-secure-store` (hardware-backed on supported devices) |
| **Default Tracker Blocking** | Even without DoH, the local DNS proxy blocks common trackers and phishing domains |
| **Fallback Handling** | If encrypted DNS fails, falls back to configured plaintext DNS with user notification |

---

## 7. Battery & Performance Optimization

VPN runs with minimal overhead and enters sleep mode when the screen is off.

| Sub-Feature | Description |
|-------------|-------------|
| **Separate Process** | Android VPN runs as a separate foreground service; iOS uses Network Extension — zero UI thread impact |
| **Sleep Mode** | VPN enters low-power mode when the device screen is off; no unnecessary packet processing |
| **Throttled Stats Updates** | UI receives stats updates at maximum 1 per second to avoid unnecessary re-renders |
| **React Compiler** | Enabled for automatic memoization of React components |
| **Lazy Screen Loading** | Heavy screens (analytics, blocklist detail) loaded on demand |
| **Instant App Open** | Splash screen preload ensures the app opens instantly |
| **Minimal Background Processing** | No polling, no background sync (except scheduled blocklist updates) |
| **Foreground Notification** | Android foreground service notification keeps the VPN alive without excessive battery drain |

---

## 8. Scheduled Protection

Set start/stop times for the VPN with custom rules per schedule.

| Sub-Feature | Description |
|-------------|-------------|
| **Create Schedules** | Define time-based rules to automatically start or stop the VPN |
| **Start & End Time** | Custom time pickers for schedule start and end |
| **Day of Week Selector** | Toggle chips for each day (Mon–Sun) with quick actions for Weekdays/Weekends/All |
| **Start/Stop Action** | Choose whether the schedule starts or stops the VPN |
| **Enable/Disable** | Toggle schedules on/off without deleting them |
| **Edit & Delete** | Full CRUD operations on schedule rules with confirmation dialogs |
| **Maximum 10 Schedules** | Configurable limit to prevent excessive background tasks |
| **Background Task Registration** | Uses `expo-task-manager` and `expo-background-fetch` for real OS-level scheduled execution |
| **Active Schedule Detection** | Dashboard shows whether a schedule is currently active |
| **Next Scheduled Action** | Display the next upcoming schedule action on the dashboard |
| **Default Values** | New schedules default to 10 PM–7 AM on all days |

---

## 9. Detailed Analytics & Charts

Interactive graphs showing ad-block history, bandwidth saved, top blocked domains, and threat statistics.

| Sub-Feature | Description |
|-------------|-------------|
| **Time Range Selector** | View analytics for Day, Week, Month, or Year |
| **Traffic Chart** | Dual-line SVG chart (blocked vs allowed) with gradient fills and Y-axis scale |
| **Stats Summary Grid** | Total blocked, Data saved, Blocking rate, Threats stopped |
| **Top Blocked Domains** | Bar chart showing the most frequently blocked domains with actual counts |
| **Per-App Breakdown** | Pie chart showing distribution of blocked requests across apps |
| **Threat Categorization** | Domains classified into Ads, Trackers, Malware, Phishing, Social, Other — using blocklist source category metadata |
| **Bandwidth Saved Trend** | Line chart showing bandwidth savings over time with actual `bytesSaved` data |
| **Share/Export** | Share analytics summary as text or image |
| **Domain "See All"** | Navigate to full domain list from analytics |
| **Empty State Handling** | Graceful display when no analytics data is available (zero-state charts) |
| **Time Series Aggregation** | Stats aggregated by hour, day, week, and month with proper date boundary handling |
| **90-Day Retention** | Analytics data retained for 90 days with automatic pruning |

---

## 10. Home Screen Widget

Quick toggle and stats display on the home screen without opening the app.

| Sub-Feature | Description |
|-------------|-------------|
| **Quick Toggle** | Start/stop VPN directly from the home screen widget |
| **Blocked Count** | Display today's blocked request count on the widget |
| **15-Minute Refresh** | Widget data refreshed every 15 minutes |
| **iOS WidgetKit** | Native iOS widget via WidgetKit (implemented as native module) |
| **Android App Widget** | Native Android widget via AppWidgetProvider (implemented as native module) |
| **Widget Configuration** | Configured in `app.config.ts` under the `expo-widget` plugin |

---

## 11. Dark Mode & Professional Themes

Multiple finely crafted color schemes with seamless switching.

| Sub-Feature | Description |
|-------------|-------------|
| **3 Built-In Themes** | Light, Dark, OLED (pure black background for AMOLED screens) |
| **System Theme Detection** | Automatically follows the device's system theme setting |
| **25+ Color Tokens** | Each theme defines: background, foreground, primary, secondary, accent, muted, destructive, card, border, success, warning, info, plus 13 semantic aliases |
| **Spacing & Typography** | Complete design token system including spacing scale, font sizes, border radii, and shadows |
| **MMKV Persistence** | Theme preference persisted across app restarts |
| **Instant Switching** | Theme changes apply instantly without app restart |
| **Theme Preview** | Landing page shows Light/Dark/OLED mode previews |
| **Emerald/Green Accent** | Brand-consistent green accent color across all themes |

---

## 12. Onboarding & Setup Wizard

Step-by-step permission flow to install VPN profile with clear explanations.

| Sub-Feature | Description |
|-------------|-------------|
| **5-Step Wizard** | Welcome → Why VPN Permission → Permission Guide → Blocklist Selection → Complete |
| **Welcome Screen** | App description, feature highlights, and Get Started button |
| **Permission Explainer** | Clear explanation of why VPN permission is needed and what it does |
| **System Dialog Handling** | Guides the user through the OS-level VPN permission dialog |
| **Blocklist Selection** | Pre-selected recommended blocklists (EasyList, EasyPrivacy, AdGuard Base, StevenBlack, OISD) with toggle options |
| **Skip Option** | Users can skip onboarding and configure later |
| **Progress Dots** | Visual indicator showing current step in the onboarding flow |
| **Animated Transitions** | Smooth step-to-step animations using react-native-reanimated |
| **Completion Navigation** | Automatically navigates to the Dashboard upon completion |
| **One-Time Only** | Onboarding only shown on first launch; completion persisted in MMKV |

---

## 13. Backup & Restore

Export all settings and custom rules to a JSON file; restore or sync across devices.

| Sub-Feature | Description |
|-------------|-------------|
| **Export Backup** | Generate a JSON file containing all app settings, custom rules, blocklist configuration, schedules, and per-app profiles |
| **Include/Exclude Toggles** | Choose which data categories to include in the backup (rules, blocklists, profiles, schedules, settings) |
| **Import Backup** | Restore settings from a previously exported JSON file |
| **Overwrite Warning** | Confirmation dialog warning that importing will overwrite current settings |
| **Validation** | Backup files validated for structural integrity before import |
| **Last Backup Date** | Display when the last successful backup was created |
| **Progress Indicator** | Visual progress feedback during import/export operations |
| **Error Handling** | Clear error messages for corrupt or incompatible backup files |
| **File System Integration** | Uses `expo-document-picker` for file selection and `expo-file-system` for file operations |
| **VPN Config & Theme Persistence** | Backup includes VPN configuration and theme preference |

---

## 14. Smart Notifications

Optional alerts for VPN status changes and suspicious traffic patterns.

| Sub-Feature | Description |
|-------------|-------------|
| **VPN Status Alerts** | Notification when VPN disconnects unexpectedly |
| **High Blocking Rate** | Alert when an unusually high number of requests are being blocked |
| **Suspicious Traffic** | Warning when detecting potential security threats in DNS queries |
| **Configurable** | Each notification type can be individually enabled/disabled in Settings |
| **Local Notifications Only** | All notifications use `expo-notifications` for local delivery — no push notification server |
| **Haptic Feedback** | Physical feedback on notification interactions using `expo-haptics` |

---

## 15. Local-Only Architecture & Privacy

All filtering happens on-device. No logs, no analytics, no data ever leaves the device.

| Sub-Feature | Description |
|-------------|-------------|
| **Zero External Servers** | No cloud backend, no API calls to external services (except blocklist URL fetches) |
| **No Data Collection** | The app collects zero personal data — stated clearly in the privacy policy |
| **On-Device Processing** | All DNS filtering, blocklist parsing, and stats computation happens locally |
| **Encrypted Local Storage** | Sensitive data encrypted in MMKV with per-installation unique keys |
| **SecureStore for Credentials** | VPN credentials and DNS encryption keys stored in hardware-backed SecureStore |
| **No Analytics Telemetry** | The analytics service is entirely local — stored in MMKV, never transmitted |
| **Sentry Opt-In** | Crash reporting via Sentry is optional and can be disabled; only error breadcrumbs sent |
| **Proxy Support** | Blocklist fetches can be routed through a user-configured proxy |
| **Comprehensive Privacy Policy** | In-app privacy policy screen covering data collection, VPN permissions, and storage |

---

## Screens & Navigation

19 screens organized with Expo Router file-based navigation.

### Tab Screens (4)
| Screen | Route | Purpose |
|--------|-------|---------|
| **Dashboard** | `/(tabs)/` | Main screen with VPN toggle, live stats, traffic graph, top domains |
| **Blocklists** | `/(tabs)/blocklists` | Blocklist sources, custom rules, whitelist management |
| **Apps** | `/(tabs)/apps` | Per-app VPN control with protect/bypass toggles |
| **Settings** | `/(tabs)/settings` | All app configuration organized in 7 sections |

### Tab Sub-Screens (4)
| Screen | Route | Purpose |
|--------|-------|---------|
| **Analytics** | `/(tabs)/analytics` | Detailed charts, stats, domain breakdown |
| **Schedules** | `/(tabs)/schedules` | Schedule list with CRUD operations |
| **Add Schedule** | `/(tabs)/add-schedule` | Create new schedule with time/day/action picker |

### Stack Screens (8)
| Screen | Route | Purpose |
|--------|-------|---------|
| **Onboarding** | `/onboarding` | 5-step setup wizard for new users |
| **Add Source** | `/add-source` | Add custom blocklist URL with preview |
| **Domain Editor** | `/domain-editor` | Bulk domain import/edit with block/allow toggle |
| **Filter Rule Edit** | `/filter-rule-edit` | Edit individual filter rule |
| **Blocklist Detail** | `/blocklist-detail` | Blocklist source info, enable/disable, sample entries |
| **Schedule Editor** | `/schedule-editor` | Full schedule editor with time/day/action |
| **Import/Export** | `/import-export` | Backup creation and restoration |
| **About** | `/about` | App info, licenses, privacy/terms links |
| **Privacy Policy** | `/privacy-policy` | Comprehensive privacy policy |

### Utility Screens (2)
| Screen | Route | Purpose |
|--------|-------|---------|
| **404** | `/[...unmatched]` | Not found screen with Go Home button |

---

## UI Component Library

18 custom-built, production-quality UI components with accessibility, animations, and theming.

| Component | Description |
|-----------|-------------|
| **Button** | 5 variants (primary, secondary, ghost, destructive, outline), 3 sizes, loading state, icon support, haptic feedback, spring press animation |
| **Card** | Container with Header/Title/Description/Content/Footer subcomponents, FadeInDown animation |
| **Switch** | Toggle switch with animated thumb, spring interpolation, haptic feedback, label |
| **Badge** | 5 color variants (success, warning, error, info, default), 3 sizes |
| **ShieldIcon** | SVG shield with 3 animated states: protected (green pulse), unprotected (gray), connecting (yellow spin) |
| **StatsCounter** | Animated number counter with spring bounce on value change |
| **ProgressBar** | Animated fill with spring animation, label + percentage display |
| **MiniChart** | SVG sparkline with bezier curves, gradient fill, auto-scaling |
| **ListItem** | Row with icon, title, subtitle, trailing element, spring press animation |
| **SectionHeader** | Title + optional action button, FadeIn entrance |
| **EmptyState** | Icon + title + description + action button, centered layout |
| **LoadingSkeleton** | 4 variants (text, circle, rectangle, card), shimmer animation |
| **Modal** | Bottom sheet with drag handle, snap points, gesture dismissal, animated backdrop |
| **SearchBar** | Animated border on focus, clear button, search icon |
| **ToggleChip** | Selectable chip with interpolateColor transition, spring scale |
| **VpnToggle** | Hero circular VPN toggle with pulsing glow ring, SVG power icon |
| **TrafficGraph** | SVG dual-line chart (blocked/allowed), gradient fills, Y-axis, grid, legend |
| **DomainListEditor** | Add with validation, swipe-to-delete, duplicate detection, FlatList |

---

## State Management

### Zustand Stores (9)
| Store | Purpose | Persistence |
|-------|---------|-------------|
| `useVpnStore` | VPN connection state, stats, config | MMKV (connection preference) |
| `useStatsStore` | Current stats, history, top domains, per-app breakdown | MMKV |
| `useDashboardStore` | Dashboard UI state, time range, DNS encryption | MMKV |
| `useBlocklistStore` | Blocklist sources, loading state, search | MMKV |
| `useFilterRuleStore` | Custom rules, whitelist, blacklist, search | MMKV |
| `useAppProfileStore` | Installed apps, per-app profiles, filter mode | MMKV |
| `useSettingsStore` | Theme, DNS, notifications, battery, schedules | MMKV |
| `useScheduleStore` | Schedule rules, CRUD operations | MMKV |
| `useAnalyticsStore` | Chart data, time range, threat stats | MMKV |

### Presentation Hooks (9)
| Hook | Purpose |
|------|---------|
| `useVpnControl` | VPN start/stop with permission handling and native module events |
| `useLiveStats` | Real-time stats subscription with 1/sec throttle |
| `useOnboarding` | Multi-step wizard state with completion persistence |
| `useBlocklists` | Unified blocklist + filter rule operations |
| `useAppProfiles` | Per-app VPN control operations |
| `useSettings` | Settings auto-load and toggle operations |
| `useSchedules` | Schedule CRUD and background task management |
| `useAnalytics` | Analytics data fetching with computed metrics |
| `useLiveStats` | Real-time VPN stats with proper repository layer access |

---

## Data Layer

### Local Storage (7 modules)
| Module | Purpose |
|--------|---------|
| `MmkvStorage` | Typed get/set with per-installation encryption key from SecureStore |
| `SecureStorage` | `expo-secure-store` wrapper for VPN credentials and DoH keys |
| `StatsStorage` | Time-series indexed blocked request history with per-app breakdown |
| `FilterRuleStorage` | Filter rules with source-based indexing and fast domain lookup |
| `BlocklistCache` | Downloaded blocklist content with hash verification and ETag support |
| `ScheduleStorage` | Schedule rule persistence with entity serialization |
| `AppProfileStorage` | Per-app VPN profiles with bundleId fast lookup |

### Remote (2 modules)
| Module | Purpose |
|--------|---------|
| `BlocklistApi` | Axios-based blocklist fetching with timeout, retry, and ETag conditional requests |
| `BlocklistParser` | Parses 4 blocklist formats: Hosts, AdGuard, Domain list, Dnsmasq — with auto-detection |

### DTOs (6 mappers)
| DTO | Purpose |
|-----|---------|
| `FilterRuleDto` | Maps between FilterRule entity and storage/API format |
| `VpnStatsDto` | Maps between VpnStats entity and native module event data |
| `BlocklistSourceDto` | Maps between BlocklistSource entity and storage format |
| `ScheduleRuleDto` | Maps between ScheduleRule entity and storage format |
| `AppProfileDto` | Maps between AppProfile entity and storage format |
| `BackupDto` | Schema for backup export/import with type-safe mapping |

### Repositories (7 implementations)
| Repository | Implements | Key Features |
|------------|------------|--------------|
| `VpnRepository` | `IVpnRepository` | Native module integration, event listeners, production mock guard |
| `FilterRuleRepository` | `IFilterRuleRepository` | CRUD, import/export, toggle, active count |
| `BlocklistRepository` | `IBlocklistRepository` | Fetch + cache, source CRUD, update all enabled |
| `AppProfileRepository` | `IAppProfileRepository` | Native `getInstalledApps()`, profile CRUD, batch updates |
| `ScheduleRepository` | `IScheduleRepository` | CRUD, background task registration via expo-task-manager |
| `StatsRepository` | `IStatsRepository` | Time-range queries, aggregation, daily breakdowns |
| `BackupRepository` | `IBackupRepository` | Full export/import with validation, metadata extraction |

---

## Native VPN Module

Custom Expo module (`expo-vpn-local`) with full platform-specific implementations.

### JavaScript API
| Method | Returns | Description |
|--------|---------|-------------|
| `startVpn(config)` | `Promise<void>` | Start VPN with given configuration |
| `stopVpn()` | `Promise<void>` | Stop the active VPN |
| `getStats()` | `Promise<VpnStats>` | Get current VPN statistics |
| `isVpnActive()` | `Promise<boolean>` | Check if VPN is currently active |
| `requestVpnPermission()` | `Promise<boolean>` | Request VPN permission from OS |
| `updateFilterRules(rules)` | `Promise<void>` | Hot-update filter rules without restart |
| `getInstalledApps()` | `Promise<AppInfo[]>` | List installed apps with bundle IDs |
| `isDevelopmentMode()` | `boolean` | Check if dev mock is active |
| `isNativeModuleAvailable()` | `boolean` | Check if native module is loaded |
| `addStatsListener(handler)` | `Subscription` | Subscribe to real-time stats updates |
| `addBlockedRequestListener(handler)` | `Subscription` | Subscribe to individual blocked request events |
| `onVpnStateChanged(handler)` | `Subscription` | Subscribe to VPN state changes |

### Android Implementation (Kotlin)
| File | Purpose |
|------|---------|
| `VpnLocalModule.kt` | Expo Module bridge with `@ExpoMethod` annotations |
| `VpnLocalService.kt` | `VpnService` with TUN interface, foreground notification, per-app routing |
| `DnsProxy.kt` | Local DNS proxy with DoH (RFC 8484), blocked response generation, stats tracking |
| `DomainBlocklist.kt` | Thread-safe trie-based domain blocklist with wildcard support |

### iOS Implementation (Swift)
| File | Purpose |
|------|---------|
| `VpnLocalModule.swift` | Expo Module bridge with `@ExpoMethod` annotations |
| `PacketTunnelProvider.swift` | `NEPacketTunnelProvider` with virtual interface, IPC via `sendProviderMessage` |
| `DnsProxy.swift` | Local DNS proxy using `NWConnection` with DoH support |
| `DomainBlocklist.swift` | Thread-safe trie-based domain blocklist with wildcard support |

---

## Testing

### Test Files (43 total)

| Category | Count | Coverage Area |
|----------|-------|---------------|
| **Domain Entity Tests** | 8 | All 8 entities — creation, validation, immutability, factory methods |
| **Domain Use-Case Tests** | 11 | All 12 use cases with mock repositories |
| **Data Local Tests** | 6 | MmkvStorage, FilterRuleStorage, BlocklistCache, ScheduleStorage, AppProfileStorage, SecureStorage |
| **Data Remote Tests** | 1 | BlocklistParser — 4 format parsing |
| **Data Repository Tests** | 4 | VpnRepository, FilterRuleRepository, BlocklistRepository, StatsRepository |
| **Presentation Store Tests** | 2 | useVpnStore, useSettingsStore |
| **Shared Helper Tests** | 2 | DomainValidator, TimeUtils |
| **Integration Tests** | 6 | Blocklist, filter-rule, backup-restore, schedule, DNS-encryption, analytics workflows |
| **E2E Maestro Tests** | 4 | Onboarding, VPN toggle, add rule, settings |

---

## CI/CD & DevOps

| Component | Technology |
|-----------|------------|
| **CI Pipeline** | GitHub Actions — lint, typecheck, unit tests, integration tests on every PR |
| **Release Pipeline** | GitHub Actions → EAS Build → Sentry sourcemaps → EAS Submit |
| **Build Service** | EAS Build with development, staging, and production profiles |
| **Store Submission** | EAS Submit to TestFlight (iOS) and Play Internal (Android) |
| **Crash Reporting** | Sentry (`@sentry/react-native`) with performance tracing |
| **Monitoring** | `CrashReporter` + `Logger` wrapper with breadcrumb tracking |
| **Environment Config** | `EXPO_PUBLIC_EAS_PROJECT_ID`, `EXPO_PUBLIC_SENTRY_DSN` |

---

## Security Measures

| Measure | Implementation |
|---------|----------------|
| **Per-Install Encryption Key** | Unique 64-char hex key generated via `crypto.getRandomValues()`, stored in SecureStore |
| **No Math.random() Fallback** | Encryption key generation throws if `crypto.getRandomValues` unavailable |
| **Encrypted Storage Proxy** | Throws error if accessed before initialization — never silently falls back to unencrypted |
| **SecureStore for Credentials** | VPN config, DNS encryption keys in hardware-backed storage |
| **No Hardcoded Keys** | All secrets read from environment variables or generated per-installation |
| **Production Mock Guard** | VpnRepository rejects all operations if dev-mock module detected in production |
| **No Console Logging** | All `console.*` replaced with `Logger` → `CrashReporter` → Sentry breadcrumbs |
| **Input Validation** | All domain inputs validated against RFC 1035; enum values validated on deserialization |
| **Minimal Permissions** | Only `BIND_VPN_SERVICE` (Android) and Network Extension (iOS) — no location, microphone, camera |
| **VPN Profile Integrity** | iOS Network Extension runs in sandboxed process; Android VpnService in separate process |

---

## Accessibility

| Feature | Implementation |
|---------|----------------|
| **48px Touch Targets** | All interactive elements meet minimum 48×48dp touch target size |
| **Accessibility Labels** | All buttons, toggles, and interactive elements have `accessibilityLabel` |
| **Accessibility Hints** | Complex interactions include `accessibilityHint` describing the action |
| **Accessibility Roles** | Proper `accessibilityRole` on all elements (button, switch, image, header) |
| **Accessibility State** | Toggles report `accessibilityState={{ checked }}`; loading states report `busy` |
| **Screen Reader Support** | Decorative elements marked with `accessibilityElementsHidden` |
| **Dynamic Font Scaling** | UI respects system font size settings |
| **Semantic Navigation** | Proper heading levels and landmark roles for screen reader navigation |
| **Color Independence** | Information never conveyed by color alone — always paired with icons or text |
| **High Contrast** | OLED theme provides maximum contrast for low-vision users |
