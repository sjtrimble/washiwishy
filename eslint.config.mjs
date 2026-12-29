import eslint from '@eslint/js';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

const componentProperty = (name) =>
  `Decorator[expression.callee.name="Component"] > CallExpression > ObjectExpression > Property[key.name=${name}]`;
const noInlineTemplate = {
  selector: componentProperty('"template"'),
  message: 'Put the HTML in its own file and use templateUrl.',
};

export default defineConfig([
  {
    files: ['src/**/*.ts'],
    extends: [
      eslint.configs.recommended,
      tseslint.configs.recommended,
      tseslint.configs.stylistic,
      angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': [
        'error',
        [
          { type: 'element', prefix: 'app', style: 'kebab-case' },
          { type: 'attribute', prefix: 'app', style: 'camelCase' },
        ],
      ],
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: 'app', style: 'camelCase' },
      ],
    },
  },
  {
    // Konva draws the board in the editor and in downloads. Nothing else may use it.
    files: ['src/**/*.ts'],
    ignores: ['src/app/features/editor/board-{canvas,exporter,painter}.ts', 'src/**/*.spec.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['konva', 'konva/*'] }],
    },
  },
  {
    // Component HTML lives in its own .html file, and feature styles live in src/styles.
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts', 'src/app/shared/ui/**'],
    rules: {
      'no-restricted-syntax': [
        'error',
        noInlineTemplate,
        {
          selector: componentProperty('/^(styles|styleUrl|styleUrls)$/'),
          message: 'Put styles in src/styles (modules or pages), not on the component.',
        },
      ],
    },
  },
  {
    // Shared building blocks keep a stylesheet beside the component, but never inline.
    files: ['src/app/shared/ui/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: {
      'no-restricted-syntax': [
        'error',
        noInlineTemplate,
        {
          selector: componentProperty('"styles"'),
          message: 'Put styles in a .scss file beside the component and use styleUrl.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
  },
]);
