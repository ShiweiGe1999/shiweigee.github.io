import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Custom domain (shiweigee.com via public/CNAME) serves from the root.
export default defineConfig({
  base: '/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 700,
  },
});
