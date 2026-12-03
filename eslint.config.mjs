import js from '@eslint/js';
import html from '@html-eslint/eslint-plugin';
import { TEMPLATE_ENGINE_SYNTAX } from '@html-eslint/parser';
import nodePlugin from 'eslint-plugin-n';
import globals from 'globals';

const accessibilityRules = Object.fromEntries(
  [
    'no-abstract-roles',
    'no-accesskey-attrs',
    'no-aria-hidden-body',
    'no-aria-hidden-on-focusable',
    'no-empty-headings',
    'no-heading-inside-button',
    'no-invalid-role',
    'no-non-scalable-viewport',
    'no-positive-tabindex',
    'no-redundant-role',
    'no-skip-heading-levels',
    'require-content',
    'require-frame-title',
    'require-img-alt',
    'require-input-label',
    'require-meta-viewport',
  ].map((rule) => [`html/${rule}`, 'error']),
);

export default [
  { ignores: ['public/vendor/', 'docs/mockups/', 'coverage/', 'test-results/', 'playwright-report/'] },
  {
    files: ['**/*.{js,mjs}'],
    ...js.configs.recommended,
    rules: { ...js.configs.recommended.rules, complexity: ['error', 15] },
  },
  {
    files: ['index.js', 'e2e/**/*.js', '*.config.js'],
    ...nodePlugin.configs['flat/recommended-script'],
  },
  {
    files: ['*.mjs'],
    ...nodePlugin.configs['flat/recommended-module'],
  },
  {
    files: ['e2e/**/*.js'],
    languageOptions: { globals: { ...globals.browser, google: 'readonly' } },
    rules: {
      'no-empty-pattern': ['error', { allowObjectPatternsAsParameters: true }],
      'n/no-unsupported-features/node-builtins': ['error', { ignores: ['localStorage', 'navigator'] }],
    },
  },
  {
    files: ['public/js/**/*.js'],
    languageOptions: { sourceType: 'module', globals: { ...globals.browser, google: 'readonly' } },
  },
  {
    files: ['views/**/*.ejs'],
    plugins: { html },
    language: 'html/html',
    languageOptions: { templateEngineSyntax: TEMPLATE_ENGINE_SYNTAX.ERB },
    rules: { ...html.configs.recommended.rules, ...accessibilityRules, 'html/indent': ['error', 2] },
  },
];
