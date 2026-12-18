import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5173,
    fs: { allow: ['..'] },
    proxy: {
      // The game server runs on 8787; the client talks to it through /ws on the same origin.
      '/ws': { target: 'ws://localhost:8787', ws: true },
    },
  },
});
