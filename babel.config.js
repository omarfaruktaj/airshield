module.exports = function (api) {
  api.cache(true);

  const isTest = process.env.NODE_ENV === 'test';

  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
      'nativewind/babel',
    ],
    plugins: [
      // expo-router plugin for file-based routing (skip in test env)
      ...(isTest ? [] : ['expo-router/babel']),

      // react-native-reanimated MUST be the last plugin
      'react-native-reanimated/plugin',
    ],
  };
};