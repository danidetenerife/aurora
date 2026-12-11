/// <reference types="vitest" />
/// <reference types="vite-plugin-svgr/client" />
import { execSync } from 'child_process';
import path from 'path';
import { codecovVitePlugin } from '@codecov/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { devtools } from '@tanstack/devtools-vite';
import { tanstackRouter } from '@tanstack/router-vite-plugin';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';

const commitHash = (() => {
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'unknown';
  }
})();

export default defineConfig(({ command }) => ({
  resolve: {
    alias: [
      {
        find: /.*logo-icon-waves\.png$/,
        replacement: path.resolve(__dirname, 'src/assets/logo-icon-waves.png'),
      },
    ],
  },
  define: {
    __COMMIT_HASH__: JSON.stringify(commitHash),
  },
  plugins: [
    ...(command === 'serve' ? [devtools()] : []),
    tanstackRouter({ autoCodeSplitting: command === 'build' }),
    react(),
    tailwindcss(),
    svgr(),
    codecovVitePlugin({
      enableBundleAnalysis: process.env.CODECOV_TOKEN !== undefined,
      bundleName: 'player',
      uploadToken: process.env.CODECOV_TOKEN,
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes('node_modules')) {
            return undefined;
          }
          if (
            id.includes('recharts') ||
            id.includes('d3-') ||
            id.includes('react-activity-calendar')
          ) {
            return 'vendor-charts';
          }
          if (id.includes('motion') || id.includes('framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('@tanstack')) {
            return 'vendor-tanstack';
          }
          if (id.includes('lucide-react') || id.includes('react-icons')) {
            return 'vendor-icons';
          }
          if (
            id.includes('react-dom') ||
            id.includes('node_modules/react/') ||
            id.includes('scheduler')
          ) {
            return 'vendor-react';
          }
          if (id.includes('luxon') || id.includes('zod')) {
            return 'vendor-utils';
          }
          return undefined;
        },
      },
    },
  },
  clearScreen: false,
  server: {
    host: process.env.VITE_HOST ?? 'localhost',
    port: 5173,
    strictPort: true,
    watch: {
      ignored: ['**/src-tauri/**'],
    },
    proxy: {
      '/api': {
        target: 'http://localhost:4120',
        changeOrigin: true,
      },
    },
  },
  test: {
    globals: true,
    clearMocks: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    reporters: ['default', ...(process.env.CI ? ['junit'] : [])],
    outputFile: { junit: './test-results/junit.xml' },
    coverage: {
      reporter: ['text', 'lcov', 'html'],
      exclude: [
        'node_modules/',
        'src/test/',
        '**/*.test.{ts,tsx}',
        '**/*.config.{ts,js}',
        'dist/',
        'src-tauri/',
      ],
    },
  },
}));
