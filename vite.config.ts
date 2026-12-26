import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const offlineStandIns = [
  { find: /^firebase\/app$/, file: 'app.ts' },
  { find: /^firebase\/auth$/, file: 'auth.ts' },
  { find: /^firebase\/database$/, file: 'database.ts' },
  { find: /^vuefire$/, file: 'vuefire.ts' },
  { find: /^\.\/credentials$/, file: 'credentials.ts' }
].map(({ find, file }) => ({ find, replacement: path.resolve(__dirname, 'preview', file) }))

// The web fonts need a network, so the preview falls back to local ones.
const withoutWebFonts: Plugin = {
  name: 'offline-preview',
  transformIndexHtml: (html) => html.replace(/\s*<link[^>]*fonts\.(googleapis|gstatic)[^>]*>/g, '')
}

export default defineConfig(({ command, mode }) => {
  // Dev server only, so the stand-ins can never end up in a production build.
  const offline = command === 'serve' && mode === 'offline'

  return {
    plugins: [tailwindcss(), vue(), offline && withoutWebFonts],
    ssr: {
      // Use the same named exports as the browser instead of the package's CommonJS entry point.
      noExternal: ['rrule']
    },
    resolve: {
      alias: [
        ...(offline ? offlineStandIns : []),
        { find: '@', replacement: path.resolve(__dirname, './src') }
      ]
    },
    // A separate cache and port keep the preview from disturbing the regular dev server.
    ...(offline && { cacheDir: 'node_modules/.vite-preview', server: { port: 4180 } })
  }
})
