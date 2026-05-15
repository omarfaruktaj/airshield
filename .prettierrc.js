module.exports = {
  // Prettier configuration for AirShield
  // Consistent code formatting across the team

  printWidth: 100,
  tabWidth: 2,
  useTabs: false,
  semi: true,
  singleQuote: true,
  trailingComma: 'all',
  bracketSpacing: true,
  jsxSingleQuote: false,
  arrowParens: 'always',
  endOfLine: 'lf',
  bracketSameLine: false,
  quoteProps: 'as-needed',

  // Plugin-specific
  tailwindFunctions: ['clsx', 'tw'],

  overrides: [
    {
      files: ['*.json'],
      options: {
        printWidth: 200,
      },
    },
    {
      files: ['*.md', '*.mdx'],
      options: {
        proseWrap: 'always',
        printWidth: 80,
      },
    },
    {
      files: ['*.yaml', '*.yml'],
      options: {
        tabWidth: 2,
        singleQuote: false,
      },
    },
  ],
};
