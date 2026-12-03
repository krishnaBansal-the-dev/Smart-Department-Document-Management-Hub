import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const directory = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig(({ mode, command }) => {
  const local = loadEnv(mode, directory, '');
  // Read in Node only. Never inject backend environment values into client code.
  const backend = loadEnv(mode, path.resolve(directory, '../server'), '');
  const port = Number(local.DEV_PORT);
  const target =
    local.API_PROXY_TARGET ||
    (backend.HOST && backend.PORT ? `http://${backend.HOST}:${backend.PORT}` : '');
  if (command === 'serve' && (!target || !Number.isInteger(port) || port < 1 || port > 65535)) {
    throw new Error(
      'Configure client/.env DEV_PORT and API_PROXY_TARGET, or server/.env HOST and PORT.',
    );
  }
  const proxy = target ? { '/api': { target, changeOrigin: false } } : undefined;
  return {
    plugins: [react()],
    server: { port, strictPort: true, proxy },
    preview: { port: Number(local.PREVIEW_PORT) || 4173, strictPort: true, proxy },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) {
              return 'vendor';
            }
            if (id.includes('node_modules/lucide-react')) {
              return 'icons';
            }
          },
        },
      },
    },
  };
});
