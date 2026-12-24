import { viteStaticCopy } from 'vite-plugin-static-copy'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tsconfigPaths from "vite-tsconfig-paths";

// https://vite.dev/config/
export default defineConfig({
  build: {
    sourcemap: 'hidden',
  },
  test: {
    environment: 'node',
  },
  plugins: [
    viteStaticCopy({
      targets: ['cmaps', 'standard_fonts', 'wasm', 'iccs', 'LICENSE'].map(name => ({
        src: 'node_modules/pdfjs-dist/' + name, dest: 'pdfjs',
      })),
    }),
    react({
      babel: {
        plugins: [
          'react-dev-locator',
        ],
      },
    }),
    tsconfigPaths()
  ],
})
