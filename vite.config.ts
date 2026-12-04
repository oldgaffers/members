import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    coverage: {
      thresholds: {
        statements: 95,
        branches: 80,
        functions: 100,
        lines: 95,
      },
    },
  },
  build: {
    copyPublicDir: false,
    outDir: 'build',
    emptyOutDir: false,
    rollupOptions: {
      output: {
        entryFileNames: 'main.js',
        assetFileNames: 'main.css',
      }
    }
  },
})
