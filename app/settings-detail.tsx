import React, { useMemo } from 'react';
import { View, StyleSheet, ScrollView, Text, Pressable, Alert } from 'react-native';
import { useLocalSearchParams, useRouter, Stack } from 'expo-router';
import { useTheme } from '@/presentation/theme/useTheme';
import { useTranslation } from '@infrastructure/i18n/useTranslation';
import { useSettings } from '@/presentation/hooks/useSettings';
import {
  SectionHeader,
  ListItem,
  Switch,
  Badge,
  Button,
  Card,
  Icon,
} from '@/presentation/components/ui';
import type { SettingsSection } from '@/shared/types/Navigation';
import * as Haptics from 'expo-haptics';

export default function SettingsDetailScreen() {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const { section } = useLocalSearchParams<{ section: SettingsSection }>();
  const settings = useSettings();
  const router = useRouter();

  const title = useMemo(() => {
    switch (section) {
      case 'dns': return 'DNS Configuration';
      case 'vpn': return 'VPN Settings';
      case 'notifications': return 'Notifications';
      case 'advanced': return 'Advanced Settings';
      case 'appearance': return 'Appearance';
      default: return 'Settings';
    }
  }, [section]);

  const handleToggle = (action: () => void) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    action();
  };

  const renderDnsContent = () => (
    <View style={styles.section}>
      <SectionHeader title="DNS Protocol" />
      <Card style={styles.card}>
        {(['none', 'doh', 'dot', 'doq'] as const).map((mode) => (
          <ListItem
            key={mode}
            title={mode.toUpperCase()}
            subtitle={
              mode === 'none' ? 'Standard DNS (Port 53)' :
              mode === 'doh' ? 'DNS over HTTPS (Encrypted)' :
              mode === 'dot' ? 'DNS over TLS (Encrypted)' : 'DNS over QUIC (Fast & Encrypted)'
            }
            onPress={() => settings.setDnsEncryption(mode)}
            trailing={settings.dnsEncryption === mode ? <Icon name="check" color={theme.colors.primary} /> : null}
          />
        ))}
      </Card>

      <View style={{ height: 20 }} />
      <SectionHeader title="Preferred Provider" />
      <Card style={styles.card}>
        {['cloudflare', 'google', 'quad9', 'adguard', 'nextdns'].map((provider) => (
          <ListItem
            key={provider}
            title={provider.charAt(0).toUpperCase() + provider.slice(1)}
            onPress={() => settings.setDefaultDnsProvider(provider as any)}
            trailing={settings.defaultDnsProvider === provider ? <Icon name="check" color={theme.colors.primary} /> : null}
          />
        ))}
      </Card>
    </View>
  );

  const renderVpnContent = () => (
    <View style={styles.section}>
      <SectionHeader title="Connectivity" />
      <ListItem
        title="Auto-Connect"
        subtitle="Start VPN automatically on boot"
        trailing={
          <Switch 
            value={settings.autoStart} 
            onValueChange={() => handleToggle(settings.toggleAutoStart)} 
          />
        }
      />
      
      <View style={{ height: 20 }} />
      <SectionHeader title="Advanced Tunneling" />
      <ListItem
        title="MTU Size"
        subtitle="Standard: 1500 bytes"
        trailing={<Text style={{ color: theme.colors.textSecondary }}>1500</Text>}
        onPress={() => Alert.alert('MTU Setting', 'MTU adjustment is currently managed automatically by the OS.')}
      />
      <ListItem
        title="Always-on VPN"
        subtitle="Configure in Android System Settings"
        onPress={() => {
          if (require('react-native').Platform.OS === 'android') {
            require('react-native').Linking.sendIntent('android.settings.VPN_SETTINGS');
          } else {
            Alert.alert('Info', 'Always-on VPN is a system-level feature on Android.');
          }
        }}
        chevron
      />
    </View>
  );

  const renderNotificationsContent = () => (
    <View style={styles.section}>
      <SectionHeader title="Alert Types" />
      <ListItem
        title="VPN Connection Status"
        subtitle="Notify when VPN starts or stops"
        trailing={
          <Switch 
            value={settings.notificationsVpnStatus} 
            onValueChange={() => handleToggle(settings.toggleNotificationsVpnStatus)} 
          />
        }
      />
      <ListItem
        title="High Blocking Rate"
        subtitle="Notify when blocking > 50 req/10s"
        trailing={
          <Switch 
            value={settings.notificationsHighBlockingRate} 
            onValueChange={() => handleToggle(settings.toggleNotificationsHighBlockingRate)} 
          />
        }
      />
      <ListItem
        title="Suspicious Traffic"
        subtitle="Notify when malicious domains detected"
        trailing={
          <Switch 
            value={settings.notificationsSuspiciousTraffic} 
            onValueChange={() => handleToggle(settings.toggleNotificationsSuspiciousTraffic)} 
          />
        }
      />
    </View>
  );

  const renderAdvancedContent = () => (
    <View style={styles.section}>
      <SectionHeader title="System" />
      <ListItem
        title="Diagnostic Logs"
        subtitle="View internal application logs"
        onPress={() => Alert.alert('Diagnostics', 'Logging is enabled. Logs are stored locally for troubleshooting.')}
        chevron
      />
      <ListItem
        title="Reset Application Cache"
        subtitle="Clears temporary blocklist data"
        onPress={() => {
          Alert.alert('Reset Cache', 'Are you sure?', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Reset', style: 'destructive', onPress: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success) }
          ]);
        }}
        destructive
      />
    </View>
  );

  const content = useMemo(() => {
    switch (section) {
      case 'dns': return renderDnsContent();
      case 'vpn': return renderVpnContent();
      case 'notifications': return renderNotificationsContent();
      case 'advanced': return renderAdvancedContent();
      default: return <Text style={{ color: theme.colors.text, padding: 20 }}>Detailed settings for {section} coming soon.</Text>;
    }
  }, [section, settings]);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Stack.Screen options={{ title, headerTitle: title }} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {content}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
  },
  section: {
    marginBottom: 24,
  },
  card: {
    borderRadius: 12,
    overflow: 'hidden',
  },
});
