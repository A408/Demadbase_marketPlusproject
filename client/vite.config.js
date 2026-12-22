import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const allowedPreviewHosts = [
  'marketpulse-web-production-5f59e6e5.up.railway.app',
  'marketpulse-client-production.up.railway.app',
  'marketpulse-client.vercel.app',
];

export default defineConfig({
  plugins: [react()],
  server: { port: 5173 },
  preview: {
    host: '0.0.0.0',
    allowedHosts: allowedPreviewHosts,
  },
});
