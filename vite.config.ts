/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite'

// Inlines the single JS chunk and CSS into index.html so dist/index.html
// runs from file:// with no network requests and no module loading.
function inlineSingleFile(): Plugin {
  return {
    name: 'inline-single-file',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = Object.values(bundle).find((f) => f.fileName === 'index.html')
      if (!html || html.type !== 'asset') return
      let source = String(html.source)
      for (const [name, file] of Object.entries(bundle)) {
        if (file.type === 'chunk' && file.isEntry) {
          const re = new RegExp(`<script[^>]*src="[^"]*${escape(name)}"[^>]*></script>\\s*`)
          source = source.replace(re, '')
          const code = file.code.replace(/<\/script/gi, '<\\/script')
          source = source.replace('</body>', () => `<script>${code}</script>\n</body>`)
          delete bundle[name]
        } else if (file.type === 'asset' && name.endsWith('.css')) {
          const re = new RegExp(`<link[^>]*href="[^"]*${escape(name)}"[^>]*>\\s*`)
          source = source.replace(re, '')
          source = source.replace('</head>', () => `<style>${String(file.source)}</style>\n</head>`)
          delete bundle[name]
        }
      }
      html.source = source
    },
  }
}

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export default defineConfig({
  base: './',
  plugins: [inlineSingleFile()],
  build: {
    target: 'es2020',
    modulePreload: false,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    rollupOptions: {
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
