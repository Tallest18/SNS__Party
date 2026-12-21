// ESLint flat config for the SNS frontend (Next.js 16 no longer ships `next lint`).
import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // XSS guard-rail (Section 3A.4): never inject HTML. If rich text is ever needed, sanitise
      // with DOMPurify and add a reviewed eslint-disable with a reason.
      'react/no-danger': 'error',
    },
  },
  prettier,
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'next-env.d.ts']),
]);
