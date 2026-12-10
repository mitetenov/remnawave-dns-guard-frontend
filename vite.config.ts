import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: {proxy: {'/api': 'http://localhost:8000'}},
  build: {
    rollupOptions: {
      output: {
        // Libraries change less often than the app; a separate chunk stays cached across releases.
        manualChunks(id) {
          if (id.includes('/node_modules/react') || id.includes('/node_modules/scheduler/')) return 'react';
          if (id.includes('/node_modules/lucide-react/')) return 'icons';
        },
      },
    },
  },
});
