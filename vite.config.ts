import { viteStaticCopy } from 'vite-plugin-static-copy'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tsconfigPaths from "vite-tsconfig-paths";
import { traeBadgePlugin } from 'vite-plugin-trae-solo-badge';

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
    traeBadgePlugin({
      variant: 'dark',
      position: 'bottom-right',
      prodOnly: true,
      clickable: true,
      clickUrl: 'https://www.trae.ai/solo?showJoin=1',
      autoTheme: true,
      autoThemeTarget: '#root'
    }), 
    tsconfigPaths()
  ],
})
