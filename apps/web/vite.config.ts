import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const agentPort = env.AGENT_PORT || '3001';
  const webPort = Number(env.WEB_PORT) || 5173;

  return {
    plugins: [react()],
    server: {
      port: webPort,
      proxy: {
        '/api': {
          target: `http://localhost:${agentPort}`,
          changeOrigin: true,
        },
      },
    },
  };
});
