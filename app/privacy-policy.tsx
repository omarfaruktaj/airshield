/**
 * Privacy Policy Screen - Comprehensive privacy policy for AirShield.
 *
 * Features:
 * - Comprehensive privacy policy text for a local-only VPN app
 * - Sections: Data Collection, VPN Permissions, Local Storage, Third-Party Services
 * - Last updated date
 * - Scrollable with safe area handling
 */

import React from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import {
  Card,
  SectionHeader,
  Button,
} from '@/presentation/components/ui';

// ── Policy Sections ──────────────────────────────────────────────────

interface PolicySection {
  title: string;
  content: string[];
}

const POLICY_SECTIONS: PolicySection[] = [
  {
    title: 'Introduction',
    content: [
      'AirShield ("we", "our", or "the App") is committed to protecting your privacy. This Privacy Policy explains how AirShield handles information when you use our mobile application.',
      'By using AirShield, you agree to the practices described in this Privacy Policy. If you do not agree, please discontinue use of the App.',
    ],
  },
  {
    title: 'Data Collection',
    content: [
      'AirShield does not collect, store, or transmit any personal data to external servers. All processing happens locally on your device.',
      'We do not collect:',
      '• Personal identification information (name, email, phone number)',
      '• Device identifiers or advertising identifiers',
      '• Browsing history or DNS query logs',
      '• Location data',
      '• Usage analytics or behavioral data',
      'The only data stored is your configuration preferences and blocking statistics, which remain entirely on your device.',
    ],
  },
  {
    title: 'VPN Permissions',
    content: [
      'AirShield uses a local VPN (Virtual Private Network) connection to filter DNS requests on your device. This is a standard Android/iOS feature that allows apps to intercept network traffic at the DNS level.',
      'Important details about VPN usage:',
      '• The VPN connection is entirely local — no data is routed through external servers',
      '• DNS requests are filtered on-device against your configured blocklists',
      '• Allowed DNS requests are forwarded to your configured DNS resolver (e.g., Cloudflare, Google)',
      '• The VPN does not change your IP address or encrypt your traffic',
      '• No browsing data, DNS queries, or network traffic is recorded or transmitted',
      '• You can disable the VPN at any time by toggling the protection switch',
    ],
  },
  {
    title: 'Local Storage',
    content: [
      'AirShield stores the following data locally on your device using encrypted storage (MMKV):',
      '• App settings and preferences (theme, DNS provider, notification preferences)',
      '• Blocklist configuration (enabled sources, custom rules, whitelist)',
      '• Schedule rules for automated VPN control',
      '• Per-app VPN profiles',
      '• Blocking statistics (number of blocked requests, data saved, etc.)',
      '• Onboarding completion status',
      '',
      'All locally stored data can be cleared at any time by using the "Clear Statistics" or "Reset All Settings" options in the Settings screen, or by uninstalling the App.',
    ],
  },
  {
    title: 'Third-Party Services',
    content: [
      'AirShield integrates with the following third-party services:',
      '',
      'DNS Resolvers: When DNS encryption is enabled, your DNS queries are sent to the configured DNS resolver (e.g., Cloudflare 1.1.1.1, Google 8.8.8.8, Quad9 9.9.9.9). These services have their own privacy policies. AirShield does not add any tracking to these queries.',
      '',
      'Blocklist Sources: AirShield downloads blocklists from third-party sources (e.g., EasyList, EasyPrivacy, StevenBlack hosts). These downloads are performed directly from your device and the content is cached locally. AirShield does not track which blocklists you enable.',
      '',
      'Sentry (Crash Reporting): AirShield uses Sentry for crash reporting in the event of an app crash. Crash reports are anonymized and do not contain personal information, browsing data, or DNS queries. Crash reporting can be disabled in Settings.',
    ],
  },
  {
    title: 'Data Security',
    content: [
      'AirShield takes the following measures to protect your data:',
      '• All local storage uses encryption via MMKV with device-specific encryption keys',
      '• Sensitive data (VPN credentials, DNS keys) is stored in the system secure keychain',
      '• No data is transmitted to AirShield servers (we don\'t have any)',
      '• The app does not request unnecessary permissions',
      '• Network connections are limited to downloading blocklists and DNS resolution',
    ],
  },
  {
    title: 'Children\'s Privacy',
    content: [
      'AirShield does not knowingly collect information from children under 13. Since we do not collect any personal data, our App is safe for users of all ages. Parents can confidently install AirShield to protect their children\'s devices from ads, trackers, and malware.',
    ],
  },
  {
    title: 'Changes to This Policy',
    content: [
      'We may update this Privacy Policy from time to time. When we do, we will:',
      '• Update the "Last Updated" date at the top of this page',
      '• Notify you through an in-app notification for significant changes',
      '• Post the updated policy within the App',
      'Your continued use of AirShield after changes constitutes acceptance of the updated policy.',
    ],
  },
  {
    title: 'Contact Us',
    content: [
      'If you have questions or concerns about this Privacy Policy, you can contact us at:',
      '• Email: privacy@airshield.app',
      '• GitHub: github.com/airshield/airshield/issues',
      '• Website: airshield.app',
    ],
  },
];

const LAST_UPDATED = 'March 5, 2026';

// ── Main Component ───────────────────────────────────────────────────

export default function PrivacyPolicyScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ─────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.lg }}
        >
          <Animated.Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.xxl,
              fontWeight: '700',
            }}
          >
            {t('privacy.title')}
          </Animated.Text>
          <Animated.Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
              marginTop: theme.spacing.xs,
            }}
          >
            {t('privacy.intro')}
          </Animated.Text>
          <Animated.Text
            style={{
              color: theme.colors.textTertiary,
              fontSize: theme.typography.fontSize.xs,
              marginTop: theme.spacing.sm,
              fontStyle: 'italic',
            }}
          >
            Last updated: {LAST_UPDATED}
          </Animated.Text>
        </Animated.View>

        {/* ── Policy Sections ─────────────────────────────────── */}
        {POLICY_SECTIONS.map((section, index) => (
          <Animated.View
            key={section.title}
            entering={FadeInDown.duration(400).delay((index + 1) * 100)}
            style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}
          >
            <SectionHeader title={section.title} />
            <Card padding="md" style={{ marginTop: theme.spacing.sm }}>
              {section.content.map((paragraph, pIndex) => (
                <Animated.Text
                  key={pIndex}
                  style={{
                    color: paragraph.startsWith('•')
                      ? theme.colors.textSecondary
                      : theme.colors.text,
                    fontSize: theme.typography.fontSize.sm,
                    lineHeight: 22,
                    marginBottom: pIndex < section.content.length - 1 ? theme.spacing.sm : 0,
                    fontWeight: paragraph.startsWith('•') ? '400' : '400',
                  }}
                >
                  {paragraph}
                </Animated.Text>
              ))}
            </Card>
          </Animated.View>
        ))}

        {/* ── Bottom Spacer ───────────────────────────────────── */}
        <View style={{ height: 24 }} />
      </ScrollView>
    </View>
  );
}

// ── Styles ───────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});
