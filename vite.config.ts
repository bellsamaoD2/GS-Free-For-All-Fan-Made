import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/images/battle': {
        target: 'https://gscompanion.com',
        changeOrigin: true,
        secure: false,
      }
    }
  }
});
