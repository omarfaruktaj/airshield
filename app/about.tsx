/**
 * About Screen - App information, version, licenses, and links.
 *
 * Features:
 * - App icon and version info
 * - App description
 * - Open source licenses section
 * - Privacy policy link
 * - Terms of service link
 * - Rate the app button
 * - GitHub/social links
 * - Made with ❤️ footer
 */

import React, { useCallback, useState } from 'react';
import {
  View,
  ScrollView,
  StyleSheet,
  Pressable,
  Alert,
  Linking,
  Platform,
} from 'react-native';
import Animated, { FadeInDown, FadeIn } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import {
  Card,
  SectionHeader,
  ListItem,
  Badge,
  Button,
  ShieldIcon,
} from '@/presentation/components/ui';

// ── App Info Constants ────────────────────────────────────────────────

const APP_VERSION = '1.0.0';
const APP_BUILD = '1';
const GITHUB_URL = 'https://github.com/airshield/airshield';
const WEBSITE_URL = 'https://airshield.app';
const TWITTER_URL = 'https://twitter.com/airshieldapp';
const PRIVACY_URL = 'https://airshield.app/privacy';
const TERMS_URL = 'https://airshield.app/terms';

// ── Open Source Licenses ──────────────────────────────────────────────

const OPEN_SOURCE_LICENSES = [
  { name: 'React Native', license: 'MIT', url: 'https://reactnative.dev' },
  { name: 'Expo', license: 'MIT', url: 'https://expo.dev' },
  { name: 'Zustand', license: 'MIT', url: 'https://github.com/pmndrs/zustand' },
  { name: 'React Native Reanimated', license: 'MIT', url: 'https://github.com/software-mansion/react-native-reanimated' },
  { name: 'React Native MMKV', license: 'MIT', url: 'https://github.com/mrousavy/react-native-mmkv' },
  { name: 'React Native SVG', license: 'MIT', url: 'https://github.com/react-native-svg/react-native-svg' },
  { name: 'Expo Router', license: 'MIT', url: 'https://github.com/expo/router' },
  { name: 'Axios', license: 'MIT', url: 'https://github.com/axios/axios' },
  { name: 'i18next', license: 'MIT', url: 'https://github.com/i18next/i18next' },
  { name: 'expo-haptics', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'expo-splash-screen', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'expo-linking', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'expo-status-bar', license: 'MIT', url: 'https://github.com/expo/expo' },
  { name: 'expo-secure-store', license: 'MIT', url: 'https://github.com/expo/expo' },
];

// ── Main Component ───────────────────────────────────────────────────

export default function AboutScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showLicenses, setShowLicenses] = useState(false);

  const handleOpenUrl = useCallback((url: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Linking.openURL(url).catch(() => {
      Alert.alert('Unable to open link', 'Please check your internet connection and try again.');
    });
  }, []);

  const handleRateApp = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const storeUrl = Platform.select({
      ios: 'https://apps.apple.com/app/airshield',
      android: 'market://details?id=com.airshield.app',
    });
    if (storeUrl) {
      Linking.openURL(storeUrl).catch(() => {
        Alert.alert('Unable to open store', 'Please search for AirShield in your app store.');
      });
    }
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header with App Icon ─────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400)}
          style={[styles.heroSection, { paddingVertical: theme.spacing.xl }]}
        >
          <View style={[styles.iconContainer, { backgroundColor: theme.colors.primary + '15', borderRadius: theme.borderRadius.xl }]}>
            <ShieldIcon state="protected" size={64} animated={false} />
          </View>
          <Animated.Text
            style={[
              styles.appName,
              {
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.xxl,
                marginTop: theme.spacing.md,
              },
            ]}
          >
            AirShield
          </Animated.Text>
          <Animated.Text
            style={[
              styles.appTagline,
              {
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.md,
                marginTop: theme.spacing.xs,
              },
            ]}
          >
            {t('app.tagline')}
          </Animated.Text>
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
            <Badge variant="info" size="md">
              v{APP_VERSION}
            </Badge>
            <Badge variant="default" size="md">
              Build {APP_BUILD}
            </Badge>
          </View>
        </Animated.View>

        {/* ── App Description ──────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(400).delay(100)} style={{ paddingHorizontal: theme.spacing.lg }}>
          <Card padding="md">
            <Animated.Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.md,
                lineHeight: 22,
              }}
            >
              {t('about.description')}
            </Animated.Text>
          </Card>
        </Animated.View>

        {/* ── Links Section ────────────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(400).delay(200)} style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}>
          <SectionHeader title={t('about.title')} />

          <Card padding="none">
            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.primary + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>🌐</Animated.Text>
                </View>
              }
              title={t('about.website')}
              subtitle="airshield.app"
              onPress={() => handleOpenUrl(WEBSITE_URL)}
              chevron
            />

            <View style={{ height: 4 }} />

            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.textTertiary + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>💻</Animated.Text>
                </View>
              }
              title={t('about.sourceCode')}
              subtitle="github.com/airshield"
              onPress={() => handleOpenUrl(GITHUB_URL)}
              chevron
            />

            <View style={{ height: 4 }} />

            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.success + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>🔒</Animated.Text>
                </View>
              }
              title={t('about.privacyPolicy')}
              subtitle="How we handle your data"
              onPress={() => router.push('/privacy-policy')}
              chevron
            />

            <View style={{ height: 4 }} />

            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.info + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>📄</Animated.Text>
                </View>
              }
              title={t('about.termsOfService')}
              subtitle="Terms and conditions"
              onPress={() => handleOpenUrl(TERMS_URL)}
              chevron
            />

            <View style={{ height: 4 }} />

            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.warning + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>🐦</Animated.Text>
                </View>
              }
              title="Twitter / X"
              subtitle="@airshieldapp"
              onPress={() => handleOpenUrl(TWITTER_URL)}
              chevron
            />

            <View style={{ height: 4 }} />

            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.accent + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>⭐</Animated.Text>
                </View>
              }
              title={t('about.rateApp')}
              subtitle="Help us improve with a review"
              onPress={handleRateApp}
              chevron
            />

            <View style={{ height: 4 }} />

            <ListItem
              icon={
                <View style={[styles.iconWrap, { backgroundColor: theme.colors.error + '15', borderRadius: theme.borderRadius.md }]}>
                  <Animated.Text style={{ fontSize: 18 }}>🐛</Animated.Text>
                </View>
              }
              title={t('about.reportBug')}
              subtitle="Report issues on GitHub"
              onPress={() => handleOpenUrl(`${GITHUB_URL}/issues`)}
              chevron
            />
          </Card>
        </Animated.View>

        {/* ── Open Source Licenses ─────────────────────────────── */}
        <Animated.View entering={FadeInDown.duration(400).delay(300)} style={{ paddingHorizontal: theme.spacing.lg, marginTop: theme.spacing.lg }}>
          <SectionHeader
            title={t('about.licenses')}
            actionLabel={showLicenses ? t('common.less') : t('common.more')}
            onAction={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowLicenses(!showLicenses);
            }}
          />

          {showLicenses && (
            <Animated.View entering={FadeIn.duration(300)}>
              <Card padding="md">
                {OPEN_SOURCE_LICENSES.map((lib, index) => (
                  <Pressable
                    key={lib.name}
                    onPress={() => handleOpenUrl(lib.url)}
                    style={[
                      styles.licenseItem,
                      {
                        paddingBottom: index < OPEN_SOURCE_LICENSES.length - 1 ? theme.spacing.sm : 0,
                        marginBottom: index < OPEN_SOURCE_LICENSES.length - 1 ? theme.spacing.sm : 0,
                        borderBottomWidth: index < OPEN_SOURCE_LICENSES.length - 1 ? 1 : 0,
                        borderBottomColor: theme.colors.borderLight,
                      },
                    ]}
                    accessibilityRole="link"
                    accessibilityLabel={`${lib.name} - ${lib.license} license`}
                  >
                    <Animated.Text
                      style={{
                        color: theme.colors.text,
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: '500',
                      }}
                    >
                      {lib.name}
                    </Animated.Text>
                    <Badge variant="default" size="sm">
                      {lib.license}
                    </Badge>
                  </Pressable>
                ))}
              </Card>
            </Animated.View>
          )}
        </Animated.View>

        {/* ── Footer ───────────────────────────────────────────── */}
        <Animated.View
          entering={FadeInDown.duration(400).delay(400)}
          style={[styles.footer, { paddingTop: theme.spacing.xl, paddingBottom: theme.spacing.lg }]}
        >
          <Animated.Text
            style={{
              color: theme.colors.textTertiary,
              fontSize: theme.typography.fontSize.sm,
              textAlign: 'center',
            }}
          >
            Made with ❤️ for your privacy
          </Animated.Text>
          <Animated.Text
            style={{
              color: theme.colors.textTertiary,
              fontSize: theme.typography.fontSize.xs,
              textAlign: 'center',
              marginTop: 4,
            }}
          >
            © {new Date().getFullYear()} AirShield Contributors
          </Animated.Text>
        </Animated.View>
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
  heroSection: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconContainer: {
    width: 96,
    height: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontWeight: '700',
  },
  appTagline: {
    fontWeight: '400',
  },
  iconWrap: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  licenseItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footer: {
    alignItems: 'center',
  },
});
