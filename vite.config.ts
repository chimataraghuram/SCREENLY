import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/popup.html'),
        preview: resolve(__dirname, 'src/preview/preview.html'),
        welcome: resolve(__dirname, 'src/welcome/welcome.html'),
        settings: resolve(__dirname, 'src/settings/settings.html'),
        convert: resolve(__dirname, 'src/convert/convert.html'),
        tools: resolve(__dirname, 'src/tools/tools.html'),
        offscreen: resolve(__dirname, 'src/offscreen/offscreen.html'),
        background: resolve(__dirname, 'src/background/service-worker.ts'),
        'content-selection': resolve(__dirname, 'src/content/selection.ts'),
        'content-fullpage': resolve(__dirname, 'src/content/fullpage.ts'),
        'content-radial': resolve(__dirname, 'src/content/radial.ts'),
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (
            chunkInfo.name === 'background' ||
            chunkInfo.name === 'content-selection' ||
            chunkInfo.name === 'content-fullpage' ||
            chunkInfo.name === 'content-radial'
          ) {
            return '[name].js';
          }
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]',
      },
    },
  },
});
