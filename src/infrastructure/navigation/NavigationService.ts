/**
 * NavigationService - Imperative navigation for deep links and programmatic routing.
 *
 * Works with Expo Router by maintaining a reference to the router object.
 * This allows navigation from outside React components (e.g., notification handlers,
 * background tasks, deep link handlers).
 */

import { Router } from 'expo-router';
import type { SettingsSection, TabScreen } from '@/shared/types/Navigation';
import { RouteNames } from '@/shared/types/Navigation';
import { logger } from '@/infrastructure/monitoring/Logger';

// ── Router Reference ─────────────────────────────────────────────────

let routerRef: Router | null = null;

/**
 * Set the router reference. Called once in the root layout component.
 *
 * Usage in _layout.tsx:
 * ```tsx
 * import { useRouter } from 'expo-router';
 * import { NavigationService } from '@/infrastructure/navigation/NavigationService';
 *
 * export default function RootLayout() {
 *   const router = useRouter();
 *   NavigationService.setRouter(router);
 *   // ...
 * }
 * ```
 */
export function setRouter(router: Router): void {
  routerRef = router;
}

/**
 * Get the current router reference. Throws if not set.
 */
function getRouter(): Router {
  if (!routerRef) {
    throw new Error(
      'NavigationService: Router not set. Call NavigationService.setRouter() in your root layout.',
    );
  }
  return routerRef;
}

// ── Navigation Methods ───────────────────────────────────────────────

/**
 * Navigate to a specific route.
 *
 * @param path - The route path
 * @param params - Optional route parameters
 */
export function navigate(path: string, params?: Record<string, string>): void {
  try {
    const router = getRouter();

    // Build the full path with query params
    if (params) {
      const queryString = Object.entries(params)
        .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
        .join('&');
      router.push(`/${path}?${queryString}`);
    } else {
      router.push(`/${path}`);
    }
  } catch (error) {
    logger.warn('NavigationService', 'navigate failed:', error);
  }
}

/**
 * Navigate to a tab screen.
 */
export function navigateToTab(screen: TabScreen): void {
  navigate(`${RouteNames.HOME}`, { screen });
}

/**
 * Navigate to the shield tab.
 */
export function navigateToShield(): void {
  navigateToTab('shield');
}

/**
 * Navigate to the stats tab.
 */
export function navigateToStats(): void {
  navigateToTab('stats');
}

/**
 * Navigate to the settings tab.
 */
export function navigateToSettings(): void {
  navigateToTab('settings');
}

/**
 * Navigate to a specific settings section.
 */
export function navigateToSettingsDetail(section: SettingsSection): void {
  navigate(RouteNames.SETTINGS_DETAIL, { section });
}

/**
 * Navigate to a blocklist detail page.
 */
export function navigateToBlocklistDetail(id: string): void {
  navigate(RouteNames.BLOCKLIST_DETAIL, { id });
}

/**
 * Navigate to the filter rule editor.
 */
export function navigateToFilterRuleEdit(ruleId?: string): void {
  if (ruleId) {
    navigate(RouteNames.FILTER_RULE_EDIT, { ruleId });
  } else {
    navigate(RouteNames.FILTER_RULE_EDIT);
  }
}

/**
 * Navigate to the schedule editor.
 */
export function navigateToScheduleEditor(scheduleId?: string): void {
  if (scheduleId) {
    navigate(RouteNames.SCHEDULE_EDITOR, { scheduleId });
  } else {
    navigate(RouteNames.SCHEDULE_EDITOR);
  }
}

/**
 * Navigate to the import/export page.
 */
export function navigateToImportExport(): void {
  navigate(RouteNames.IMPORT_EXPORT);
}

/**
 * Navigate to the onboarding flow.
 */
export function navigateToOnboarding(): void {
  navigate(RouteNames.ONBOARDING);
}

/**
 * Go back to the previous screen.
 */
export function goBack(): void {
  try {
    const router = getRouter();
    if (router.canGoBack()) {
      router.back();
    }
  } catch (error) {
    logger.warn('NavigationService', 'goBack failed:', error);
  }
}

/**
 * Reset navigation to a specific route, clearing the stack.
 */
export function reset(path: string): void {
  try {
    const router = getRouter();
    router.replace(`/${path}`);
  } catch (error) {
    logger.warn('NavigationService', 'reset failed:', error);
  }
}

/**
 * Reset to the home screen.
 */
export function resetToHome(): void {
  reset(RouteNames.HOME);
}

// ── Deep Link Handling ───────────────────────────────────────────────

/**
 * Handle a deep link URL.
 *
 * @param url - The deep link URL (e.g., "airshield://blocklist/add?url=...")
 * @returns true if the deep link was handled
 */
export function handleDeepLink(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    const pathSegments = parsedUrl.pathname.split('/').filter(Boolean);

    if (parsedUrl.protocol !== 'airshield:') {
      return false;
    }

    const [section, action] = pathSegments;

    switch (section) {
      case 'blocklist':
        if (action === 'add') {
          const blocklistUrl = parsedUrl.searchParams.get('url');
          const name = parsedUrl.searchParams.get('name');
          if (blocklistUrl) {
            navigate(RouteNames.BLOCKLIST_DETAIL, {
              url: blocklistUrl,
              ...(name ? { name } : {}),
            });
            return true;
          }
        }
        break;

      case 'rule':
        if (action === 'add') {
          const domain = parsedUrl.searchParams.get('domain');
          const ruleAction = parsedUrl.searchParams.get('action');
          if (domain) {
            navigate(RouteNames.FILTER_RULE_EDIT, {
              domain,
              ...(ruleAction ? { action: ruleAction } : {}),
            });
            return true;
          }
        }
        break;

      case 'vpn':
        if (action === 'toggle') {
          // Navigate to shield and trigger toggle
          navigateToShield();
          return true;
        }
        break;

      case 'settings':
        navigate(RouteNames.SETTINGS_DETAIL, {
          section: action ?? 'general',
        });
        return true;
    }

    return false;
  } catch (error) {
    logger.warn('NavigationService', 'Deep link handling failed:', error);
    return false;
  }
}
