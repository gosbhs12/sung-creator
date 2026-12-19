import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';

export default [
  {
    ignores: [
      'dist/',
      '.e2e/',
      '.pdf-build/',
      '.pdfs/',
      '.astro/',
      'node_modules/',
      'docs/',
      'scripts/audit/',
      'test-results/',
      'playwright-report/',
    ],
  },
  ...tseslint.configs.recommended,
  ...astro.configs.recommended,
  {
    files: ['src/**/*.astro'],
    rules: {
      // Internal links must go through withBase() so GitHub Pages sub-paths work.
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name=/^(href|src|action)$/] > Literal[value=/^\\/(?!\\/)/]',
          message: 'Use withBase() for internal URLs (GitHub Pages sub-path).',
        },
      ],
    },
  },
];
