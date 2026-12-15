import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Dev only: the browser talks to this server, and these paths are forwarded
// to the local Supabase stack inside the Codespace (no public port needed).
const localSupabase = { target: 'http://127.0.0.1:54321', changeOrigin: true }

export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: ['.app.github.dev'],
    proxy: {
      '/auth': localSupabase,
      '/rest': localSupabase,
      '/functions': localSupabase,
    },
  },
})
