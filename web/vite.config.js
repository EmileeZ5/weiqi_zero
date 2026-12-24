import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Built pages only (development needs inline scripts): the browser may run our own
// files and talk to our own API, nothing else.
const contentPolicy = () => ({
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml() {
    const api = process.env.VITE_API_URL ?? 'http://localhost:8000'
    const policy = [
      "default-src 'self'",
      `connect-src 'self' ${api}`,
      // The only outside hosts: photos in the Go news come from the sites it is read from.
      "img-src 'self' data: https://www.eurogofed.org https://britgo.org https://www.intergofed.org",
      "style-src 'self' 'unsafe-inline'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
    return [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: policy }, injectTo: 'head-prepend' }]
  },
})

export default defineConfig({
  plugins: [react(), contentPolicy()],
  test: { environment: 'jsdom', globals: true },
})
