/**
 * Metro bundler configuration for AirShield.
 *
 * Configures:
 * - NativeWind CSS transformer
 * - Custom module resolution for @/ path aliases
 * - Support for SVG assets
 */

const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');
const path = require('path');

// ── Project Root ─────────────────────────────────────────────────────

const projectRoot = __dirname;

// ── Base Config ──────────────────────────────────────────────────────

const config = getDefaultConfig(projectRoot);

// ── Performance Optimization ─────────────────────────────────────────

config.maxWorkers = 4;

// ── Custom Resolver for Path Aliases ─────────────────────────────────

const aliasMap = {
  '@': path.resolve(projectRoot, 'src'),
  '@components': path.resolve(projectRoot, 'src/presentation/components'),
  '@domain': path.resolve(projectRoot, 'src/domain'),
  '@data': path.resolve(projectRoot, 'src/data'),
  '@infrastructure': path.resolve(projectRoot, 'src/infrastructure'),
  '@shared': path.resolve(projectRoot, 'src/shared'),
};

config.resolver.alias = aliasMap;

// ── Watch Folders ────────────────────────────────────────────────────

config.watchFolders = [projectRoot];

// ── Apply NativeWind ─────────────────────────────────────────────────

module.exports = withNativeWind(config, { input: './global.css' });
