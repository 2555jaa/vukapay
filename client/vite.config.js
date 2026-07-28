import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ command }) => {
  const config = {
    plugins: [react(), tailwindcss()],
    base: './', // Use relative paths for assets in production builds
    esbuild: { drop: ['console', 'debugger'] },
    test: { environment: 'jsdom' },
  };

  if (command === 'serve') { // 'serve' is the command for development (npm run dev)
    config.server = {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:5000',
          changeOrigin: true,
          secure: false,
        }
      }
    }
  } 

  return config;
});
