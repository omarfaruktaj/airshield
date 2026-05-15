# AirShield 🛡️

**Privacy-first ad & tracker blocker for iOS and Android**

AirShield is a mobile app that creates a local VPN tunnel to block ads, trackers, malware, and other unwanted content at the DNS level. It requires no root or jailbreak and works transparently across all apps on your device.

## Features

- 🛡️ **DNS-level blocking** — Blocks ads and trackers before they load
- 📱 **Per-app control** — Choose which apps use the VPN
- 📋 **Blocklist management** — Subscribe to popular blocklists or add custom rules
- ⏰ **Scheduled protection** — Auto-enable/disable on a schedule
- 📊 **Real-time stats** — See what's being blocked in real-time
- 🔒 **DNS-over-HTTPS** — Encrypt your DNS queries
- 💾 **Backup & Restore** — Export/import all settings
- 🌙 **Dark & OLED themes** — Easy on the eyes

## Architecture

AirShield follows **Clean Architecture** with clear separation between domain, data, and presentation layers.

```
┌─────────────────────────────────────────────────┐
│                   Presentation                   │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │  Screens  │  │   Hooks  │  │  ViewModels  │  │
│  └──────────┘  └──────────┘  └──────────────┘  │
│  ┌──────────────────────────────────────────┐    │
│  │           UI Components (shadcn)          │    │
│  └──────────────────────────────────────────┘    │
├─────────────────────────────────────────────────┤
│                    Domain                        │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │ Entities  │  │ Use Cases│  │ Repositories │  │
│  └──────────┘  └──────────┘  │ (Interfaces)  │  │
│                               └──────────────┘  │
├─────────────────────────────────────────────────┤
│                     Data                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │  Storage  │  │   APIs   │  │ Repositories │  │
│  │  (MMKV)   │  │ (Axios)  │  │  (Implems)   │  │
│  └──────────┘  └──────────┘  └──────────────┘  │
├─────────────────────────────────────────────────┤
│                Infrastructure                    │
│  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │    DI     │  │   i18n   │  │   Monitoring │  │
│  │Container  │  │          │  │   (Sentry)   │  │
│  └──────────┘  └──────────┘  └──────────────┘  │
├─────────────────────────────────────────────────┤
│              Native Modules                      │
│  ┌──────────────────────────────────────────┐    │
│  │         expo-vpn-local                    │    │
│  │  Android: VpnService + DnsProxy (Kotlin)  │    │
│  │  iOS: PacketTunnelProvider (Swift)        │    │
│  └──────────────────────────────────────────┘    │
└─────────────────────────────────────────────────┘
```

See [ARCHITECTURE.md](./ARCHITECTURE.md) for detailed documentation.

## Tech Stack

| Layer          | Technology                                         |
| -------------- | -------------------------------------------------- |
| Framework      | Expo SDK 54, React Native 0.81                     |
| Language       | TypeScript 5.9                                     |
| Routing        | Expo Router 6 (File-based)                         |
| Styling        | NativeWind 4 (Tailwind CSS), Custom Theme System   |
| State          | Zustand 5 (client), TanStack Query (server)        |
| Storage        | react-native-mmkv (fast key-value), expo-secure-store |
| Networking     | Axios (blocklist fetching)                         |
| VPN            | Custom Expo module (Kotlin + Swift)                |
| Charts         | victory-native                                     |
| Analytics      | Custom analytics service + Sentry error tracking   |
| Build          | EAS Build & Submit                                 |

## Project Structure

```
AirShield/
├── app/                          # Expo Router screens
│   ├── (tabs)/                   # Tab navigation screens
│   │   ├── index.tsx             # Dashboard
│   │   ├── blocklists.tsx        # Blocklist management
│   │   ├── apps.tsx              # Per-app control
│   │   ├── analytics.tsx         # Stats & charts
│   │   ├── settings.tsx          # App settings
│   │   └── schedules.tsx         # Schedule management
│   ├── onboarding/               # Onboarding flow
│   ├── add-source.tsx            # Add blocklist source
│   └── domain-editor.tsx         # Domain rule editor
├── src/
│   ├── domain/                   # Business logic (pure TypeScript)
│   │   ├── entities/             # Immutable value objects
│   │   ├── use-cases/            # Business use cases
│   │   ├── repositories/         # Repository interfaces
│   │   └── types/                # Enums, Result type
│   ├── data/                     # Data layer implementations
│   │   ├── local/                # MMKV storage wrappers
│   │   ├── remote/               # API clients, parsers
│   │   ├── dto/                  # Data transfer objects
│   │   └── repositories/         # Repository implementations
│   ├── presentation/             # UI layer
│   │   ├── components/ui/        # Reusable UI components
│   │   ├── view-models/          # Zustand stores
│   │   ├── hooks/                # Custom React hooks
│   │   └── theme/                # Theme system
│   ├── infrastructure/           # Cross-cutting concerns
│   │   ├── di/                   # Dependency injection
│   │   ├── i18n/                 # Internationalization
│   │   ├── monitoring/           # Sentry, crash reporting
│   │   └── analytics/            # Analytics service
│   ├── shared/                   # Shared utilities
│   │   ├── helpers/              # Domain validator, time utils
│   │   ├── constants/            # App constants
│   │   └── types/                # Shared types
│   └── modules/                  # Native module stubs
├── modules/
│   └── expo-vpn-local/           # Custom VPN native module
│       ├── android/              # Kotlin: VpnService + DnsProxy
│       └── ios/                  # Swift: PacketTunnelProvider
├── tests/
│   ├── unit/                     # Unit tests
│   ├── integration/              # Integration tests
│   └── e2e/                      # Maestro E2E flows
├── .github/workflows/            # CI/CD pipelines
├── eas.json                      # EAS Build configuration
└── app.config.ts                 # Expo app configuration
```

## Setup

### Prerequisites

- Node.js 20+
- Bun (recommended) or npm
- Expo CLI (`npx expo-cli`)
- Android Studio (for Android development)
- Xcode 15+ (for iOS development, macOS only)

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/airshield.git
cd airshield/AirShield

# Install dependencies
bun install

# Copy environment variables
cp .env.example .env
# Edit .env with your configuration
```

### Running the App

```bash
# Start the development server
bun start

# Run on Android
bun run android

# Run on iOS
bun run ios
```

## Testing

### Unit Tests

```bash
# Run all unit tests
bun run test -- --testPathPattern="tests/unit"

# Run a specific test file
bun run test -- tests/unit/domain/entities/FilterRule.test.ts

# Run with coverage
bun run test -- --coverage --testPathPattern="tests/unit"
```

### Integration Tests

```bash
# Run integration tests
bun run test -- --testPathPattern="tests/integration"
```

### E2E Tests (Maestro)

```bash
# Install Maestro
curl -Ls "https://get.maestro.mobile.dev" | bash

# Run a specific flow
maestro test tests/e2e/onboarding.yaml

# Run all E2E flows
maestro test tests/e2e/
```

### Test Structure

```
tests/
├── unit/
│   ├── domain/
│   │   ├── entities/             # Entity creation, validation, immutability
│   │   ├── use-cases/            # Use case logic with mock repos
│   │   └── repositories/mocks/   # Mock repository implementations
│   ├── data/
│   │   ├── remote/               # BlocklistParser, API tests
│   │   └── local/                # Storage wrapper tests
│   └── shared/
│       └── helpers/              # Domain validator, time utils
├── integration/
│   ├── blocklist-workflow.test.ts
│   ├── filter-rule-workflow.test.ts
│   └── backup-restore.test.ts
└── e2e/
    ├── onboarding.yaml
    ├── vpn-toggle.yaml
    ├── add-rule.yaml
    └── settings.yaml
```

## Building

### Development Build

```bash
# Create a development build
eas build --profile development --platform android
eas build --profile development --platform ios
```

### Production Build

```bash
# Create a production build
eas build --profile production --platform android
eas build --profile production --platform ios
```

### Submitting to Stores

```bash
# Submit to Google Play
eas submit --platform android --profile production

# Submit to App Store / TestFlight
eas submit --platform ios --profile production
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Write tests for your changes
4. Ensure all tests pass (`bun run test`)
5. Ensure linting passes (`bun run lint`)
6. Ensure type checking passes (`bun run typecheck`)
7. Commit with conventional commits (`feat:`, `fix:`, `chore:`, etc.)
8. Push and create a Pull Request

### Code Style

- TypeScript strict mode with no `any` types in production code
- Functional components with hooks
- Immutable entities with factory methods
- Result types for error handling (no exceptions in domain layer)
- Follow the existing Clean Architecture patterns

### Pull Request Checklist

- [ ] All unit tests pass
- [ ] New code has test coverage
- [ ] Linting passes
- [ ] Type checking passes
- [ ] No breaking changes to existing APIs

## License

Proprietary — All rights reserved.
