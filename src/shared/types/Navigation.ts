/**
 * Navigation route type definitions for Expo Router.
 * All screen routes are defined here for type-safe navigation.
 */

export type RootRouteParams = {
  '(tabs)': {
    screen?: TabScreen;
  };
  'onboarding': undefined;
  'settings-detail': {
    section: SettingsSection;
  };
  'blocklist-detail': {
    id: string;
  };
  'filter-rule-edit': {
    ruleId?: string;
  };
  'schedule-editor': {
    scheduleId?: string;
  };
  'import-export': undefined;
};

export type TabScreen = 'index' | 'shield' | 'stats' | 'settings';

export type SettingsSection =
  | 'general'
  | 'dns'
  | 'vpn'
  | 'blocklists'
  | 'filter-rules'
  | 'schedules'
  | 'privacy'
  | 'appearance'
  | 'notifications'
  | 'advanced'
  | 'about';

/**
 * Deep link parameter types
 */
export type DeepLinkParams = {
  'airshield://blocklist/add': {
    url: string;
    name?: string;
  };
  'airshield://rule/add': {
    domain: string;
    action: 'block' | 'allow';
  };
  'airshield://vpn/toggle': undefined;
};

/**
 * Navigation state for tracking current route
 */
export interface NavigationState {
  currentRoute: string;
  previousRoute?: string;
  params?: Record<string, string>;
}

/**
 * Route names for type-safe navigation
 */
export const RouteNames = {
  HOME: '(tabs)' as const,
  SHIELD: 'shield' as const,
  STATS: 'stats' as const,
  SETTINGS: 'settings' as const,
  ONBOARDING: 'onboarding' as const,
  SETTINGS_DETAIL: 'settings-detail' as const,
  BLOCKLIST_DETAIL: 'blocklist-detail' as const,
  FILTER_RULE_EDIT: 'filter-rule-edit' as const,
  SCHEDULE_EDITOR: 'schedule-editor' as const,
  IMPORT_EXPORT: 'import-export' as const,
} satisfies Record<string, string>;
