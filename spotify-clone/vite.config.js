import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { createCatalogMiddleware } from './server/index.js';

/**
 * Mount the Aurora catalog middleware. The frontend calls `/api/catalog/*`
 * exclusively; the middleware dispatches to whichever provider owns the
 * requested entity (see `server/providers/`).
 */
function catalogApiPlugin(env) {
  const middleware = createCatalogMiddleware(env);
  return {
    name: 'aurora-catalog-api',
    configureServer(server) {
      server.middlewares.use('/api/catalog', middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/catalog', middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), catalogApiPlugin(env)],
    server: { port: 5173, host: '127.0.0.1', open: 'http://127.0.0.1:5173' },
  };
});
