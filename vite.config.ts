import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The second build, with --ssr, puts the server next to the pages as the one file that Cloudflare Pages runs.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react()],
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  build: isSsrBuild ? { emptyOutDir: false, rolldownOptions: { output: { entryFileNames: '_worker.js' } } } : {},
}))
