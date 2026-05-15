import WidgetKit
import SwiftUI

/**
 * Timeline Provider for the AirShield VPN Widget.
 *
 * Fetches the current VPN status and statistics from the shared App Group
 * UserDefaults and provides them to the WidgetKit renderer.
 */
struct Provider: TimelineProvider {
    let appGroup = "group.com.airshield.app"

    func placeholder(in context: Context) -> SimpleEntry {
        SimpleEntry(date: Date(), isActive: false, blockedCount: 0)
    }

    func getSnapshot(in context: Context, completion: @escaping (SimpleEntry) -> ()) {
        let entry = fetchLatestEntry()
        completion(entry)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> ()) {
        let entry = fetchLatestEntry()
        let timeline = Timeline(entries: [entry], policy: .after(Date().addingTimeInterval(60)))
        completion(timeline)
    }

    private func fetchLatestEntry() -> SimpleEntry {
        guard let defaults = UserDefaults(suiteName: appGroup) else {
            return SimpleEntry(date: Date(), isActive: false, blockedCount: 0)
        }

        let isActive = defaults.bool(forKey: "vpn_is_active")
        let blockedCount = defaults.integer(forKey: "vpn_blocked_count")

        return SimpleEntry(date: Date(), isActive: isActive, blockedCount: blockedCount)
    }
}

/**
 * Data entry for the Widget.
 */
struct SimpleEntry: TimelineEntry {
    let date: Date
    let isActive: Bool
    let blockedCount: Int
}

/**
 * Visual View for the AirShield VPN Widget.
 */
struct VpnWidgetEntryView : View {
    var entry: Provider.Entry

    var body: some View {
        VStack(spacing: 8) {
            // Shield Icon
            Image(systemName: entry.isActive ? "shield.fill" : "shield")
                .font(.system(size: 32))
                .foregroundColor(entry.isActive ? .green : .red)
                .symbolEffect(.pulse, isActive: entry.isActive)

            // Status Text
            Text(entry.isActive ? "Protected" : "Unprotected")
                .font(.caption)
                .fontWeight(.bold)
                .foregroundColor(.primary)

            // Blocked Stats
            if entry.isActive {
                Text("\(entry.blockedCount) blocked")
                    .font(.system(size: 10))
                    .foregroundColor(.secondary)
            } else {
                Text("Tap to protect")
                    .font(.system(size: 10))
                    .foregroundColor(.secondary)
            }
        }
        .padding()
        .containerBackground(for: .widget) {
            Color(UIColor.systemBackground)
        }
    }
}

/**
 * Widget Definition.
 */
struct VpnWidget: Widget {
    let kind: String = "VpnWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: Provider()) { entry in
            VpnWidgetEntryView(entry: entry)
        }
        .configurationDisplayName("AirShield Status")
        .description("View real-time protection stats.")
        .supportedFamilies([.systemSmall])
    }
}

/**
 * Preview Provider for development.
 */
#Preview(as: .systemSmall) {
    VpnWidget()
} timeline: {
    SimpleEntry(date: .now, isActive: true, blockedCount: 124)
    SimpleEntry(date: .now, isActive: false, blockedCount: 0)
}
