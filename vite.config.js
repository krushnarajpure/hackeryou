import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const backendUrl = (env.VITE_API_URL || 'http://localhost:5000').replace(/\/+$/, '')

  return {
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (/node_modules[\\/](react|react-dom|react-router-dom)[\\/]/.test(id)) return 'react-vendor'
            if (id.includes('node_modules/lucide-react')) return 'ui-vendor'
            if (id.includes('node_modules/dompurify')) return 'html-vendor'
            return undefined
          }
        }
      }
    },
    define: {
      'process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID': JSON.stringify(env.NEXT_PUBLIC_GA_MEASUREMENT_ID || '')
    },
    server: {
      proxy: {
        '/api': {
          target: backendUrl,
          changeOrigin: true
        },
        '/uploads': {
          target: backendUrl,
          changeOrigin: true
        }
      }
    }
  }
})
