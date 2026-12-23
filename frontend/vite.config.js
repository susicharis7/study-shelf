import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // The API allows only this address, so do not move to another port.
  server: { port: 5173, strictPort: true },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.js',
    env: { VITE_API_URL: 'http://api.test/api' },
    unstubGlobals: true,
  },
})
