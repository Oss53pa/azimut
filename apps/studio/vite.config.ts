import { defineConfig, loadEnv } from 'vite';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { securityHeadersPlugin } from './security-headers-plugin.js';

export default defineConfig(({ mode }) => {
  // Les origines que la politique de sécurité ouvre viennent de la même
  // configuration que l'application : l'API et le service d'authentification.
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    plugins: [react(), securityHeadersPlugin(env)],
    // T-0.13 — la galerie de F6 n'entre dans le livrable que pour la suite de
    // bout en bout, qui la demande par `AZIMUT_GALERIE=1`.
    build: {
      rollupOptions: {
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          ...(process.env['AZIMUT_GALERIE'] === '1'
            ? { galerie: fileURLToPath(new URL('./galerie.html', import.meta.url)) }
            : {}),
        },
      },
    },
  };
});
