import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' → yayımlanan yapı göreli yollarla çalışır (artifact barındırma)
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { outDir: 'dist', assetsInlineLimit: 0, sourcemap: false },
  test: { globals: true, environment: 'node', include: ['src/**/*.test.ts'] }
});
