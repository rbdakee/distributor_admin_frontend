/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  // Читаем .env-файлы (loadEnv), а не только shell-окружение.
  const env = loadEnv(mode, process.cwd(), '');
  const BACKEND = env.API_BASE_URL ?? 'http://localhost:3100';

  return {
    plugins: [react()],
    resolve: {
      alias: { '@': path.resolve(__dirname, './src') },
    },
    server: {
      port: 5173,
      proxy: {
        // В разработке проксируем API на бэкенд, чтобы не упираться в CORS.
        '/api': { target: BACKEND, changeOrigin: true },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
    },
  };
});
