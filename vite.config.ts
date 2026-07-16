import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // GitHub Pages serves this as a project page at /my-dashboard-coach/,
  // so assets need that prefix in production. Keep dev at the root.
  base: command === 'build' ? '/my-dashboard-coach/' : '/',
  plugins: [react()],
}))
