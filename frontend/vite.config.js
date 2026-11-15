
// vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Enable HTTP (no self‑signed HTTPS) for easier local dev
    https: false,
    // Bind to all interfaces so the port is reachable from other devices
    host: '0.0.0.0',
    port: 5173,

    // API proxy – forward /api calls to the FastAPI backend (HTTP)
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        // backend is HTTP, so the proxy must not enforce HTTPS validation
        secure: false,
      },
    },
  },
});