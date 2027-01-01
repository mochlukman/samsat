import { defineConfig, loadEnv } from 'vite'
import { apiBase, buildCsp } from './src/shared/config/transport'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const api = apiBase(env.VITE_API_BASE_URL, command === 'serve', process.env.DEPLOY_URL)
  return {
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(api) },
    plugins: [
      react(),
      {
        name: 'production-csp',
        apply: 'build',
        transformIndexHtml() {
          return [{
            tag: 'meta',
            attrs: {
              'http-equiv': 'Content-Security-Policy',
              content: buildCsp(api),
            },
            injectTo: 'head-prepend',
          }]
        },
      },
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined

            if (
              id.includes('/node_modules/jspdf/') ||
              id.includes('/node_modules/jspdf-autotable/') ||
              id.includes('/node_modules/xlsx/')
            ) {
              return 'reporting'
            }

            if (id.includes('/node_modules/react/') || id.includes('/node_modules/react-dom/')) {
              return 'react-vendor'
            }

            if (id.includes('/node_modules/react-router-dom/') || id.includes('/node_modules/react-router/')) {
              return 'router-vendor'
            }

            if (id.includes('/node_modules/lucide-react/')) {
              return 'icons'
            }

            return undefined
          },
        },
      },
    },
    server: {
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:8000',
          changeOrigin: true,
        },
      },
    },
  }
})
