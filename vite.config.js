import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base relativa: funciona igual en GitHub Pages (/pendientes/) que en Cloudflare Pages (/)
export default defineConfig({
  base: './',
  plugins: [react()],
});
