"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const config_plugins_1 = require("@expo/config-plugins");
const { addMetaDataItemToMainApplication, getMainApplicationOrThrow } = config_plugins_1.AndroidConfig.Manifest;
const withVpnManifest = (config) => {
    return (0, config_plugins_1.withAndroidManifest)(config, (config) => {
        const mainApplication = getMainApplicationOrThrow(config.modResults);
        // 1. Add VpnLocalService
        // We use a custom service tag because VpnService requires specific intent filters and permissions
        if (!mainApplication.service) {
            mainApplication.service = [];
        }
        const vpnService = {
            $: {
                'android:name': 'expo.modules.vpnlocal.VpnLocalService',
                'android:permission': 'android.permission.BIND_VPN_SERVICE',
                'android:exported': 'false',
                'android:foregroundServiceType': 'specialUse', // Required for Android 14+
            },
            'intent-filter': [
                {
                    action: [
                        { $: { 'android:name': 'android.net.VpnService' } }
                    ],
                },
            ],
        };
        // Add or update the service
        const existingServiceIndex = mainApplication.service.findIndex((s) => s.$['android:name'] === vpnService.$['android:name']);
        if (existingServiceIndex > -1) {
            mainApplication.service[existingServiceIndex] = vpnService;
        }
        else {
            mainApplication.service.push(vpnService);
        }
        // 2. Add VpnWidget receiver
        if (!mainApplication.receiver) {
            mainApplication.receiver = [];
        }
        const vpnWidget = {
            $: {
                'android:name': 'expo.modules.vpnlocal.VpnWidget',
                'android:exported': 'false',
            },
            'intent-filter': [
                {
                    action: [
                        { $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } },
                        { $: { 'android:name': 'expo.modules.vpnlocal.ACTION_WIDGET_TOGGLE' } }
                    ],
                },
            ],
            'meta-data': [
                {
                    $: {
                        'android:name': 'android.appwidget.provider',
                        'android:resource': '@xml/vpn_widget_info',
                    },
                },
            ],
        };
        const existingReceiverIndex = mainApplication.receiver.findIndex((r) => r.$['android:name'] === vpnWidget.$['android:name']);
        if (existingReceiverIndex > -1) {
            mainApplication.receiver[existingReceiverIndex] = vpnWidget;
        }
        else {
            mainApplication.receiver.push(vpnWidget);
        }
        // 3. Add Permissions
        const permissions = [
            'android.permission.FOREGROUND_SERVICE',
            'android.permission.FOREGROUND_SERVICE_SPECIAL_USE',
            'android.permission.POST_NOTIFICATIONS',
            'android.permission.RECEIVE_BOOT_COMPLETED',
        ];
        permissions.forEach((permission) => {
            config_plugins_1.AndroidConfig.Permissions.addPermission(config.modResults, permission);
        });
        return config;
    });
};
const withVpnEntitlements = (config) => {
    return (0, config_plugins_1.withEntitlementsPlist)(config, (config) => {
        config.modResults['com.apple.developer.networking.networkextension'] = [
            'packet-tunnel-provider',
            'dns-proxy',
            'content-filter',
        ];
        return config;
    });
};
const withVpnLocal = (config) => {
    config = withVpnManifest(config);
    config = withVpnEntitlements(config);
    return config;
};
exports.default = withVpnLocal;
