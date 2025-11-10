import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Optimize for production
    rollupOptions: {
      output: {
        manualChunks: {
          // Separate MUI into its own chunk for better caching
          'mui-vendor': ['@mui/material', '@emotion/react', '@emotion/styled'],
          'mui-icons': ['@mui/icons-material'],
        },
      },
    },
    // Enable minification
    minify: 'esbuild',
    // Increase chunk size warning limit (MUI can be large)
    chunkSizeWarningLimit: 1000,
  },
  optimizeDeps: {
    // Pre-bundle MUI for faster dev server
    include: ['@mui/material', '@emotion/react', '@emotion/styled'],
  },
})

