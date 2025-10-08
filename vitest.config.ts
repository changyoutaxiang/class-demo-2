import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['__tests__/setup.ts'],
    include: ['**/*.{test,spec}.{ts,tsx}'],
    exclude: ['e2e/**', 'node_modules/**', '.next/**', 'dist/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['lib/**/*.{ts,tsx}'],
      exclude: [
        'node_modules/**',
        '.next/**',
        'dist/**',
        'coverage/**',
        '**/*.config.{ts,js}',
        '**/*.d.ts',
        '__tests__/**',
        '__mocks__/**',
        'e2e/**',
        'tests/**',
        'lib/**/*.test.{ts,tsx}',
        'lib/**/*.spec.{ts,tsx}',
      ],
      thresholds: {
        statements: 60,
        branches: 50,
        functions: 60,
        lines: 60,
      },
    },
  },
});
