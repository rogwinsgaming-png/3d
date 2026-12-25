import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const SHEET1 = 'Gemini_Generated_Image_59ded01889683b08_80558e02.jpeg';
const SHEET2 = 'Gemini_Generated_Image_59ded01889683b08__1__7f6d3c13.jpeg';

function toDataUri(filePath: string, mime: string): string {
  const buf = fs.readFileSync(filePath);
  return `data:${mime};base64,${buf.toString('base64')}`;
}

/**
 * Inlines the two technical drawing JPEGs and SVG icon as base64 data URIs
 * so the output HTML runs completely offline from file:// or GitHub Pages.
 */
function inlineLocalAssetsPlugin() {
  return {
    name: 'inline-local-assets-singlefile',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (id.includes('DrawingsView.tsx')) {
        const s1 = toDataUri(path.resolve(__dirname, 'public/assets/aistudio', SHEET1), 'image/jpeg');
        const s2 = toDataUri(path.resolve(__dirname, 'public/assets/aistudio', SHEET2), 'image/jpeg');
        return code
          .replace('`${BASE}assets/aistudio/' + SHEET1 + '`', JSON.stringify(s1))
          .replace('`${BASE}assets/aistudio/' + SHEET2 + '`', JSON.stringify(s2));
      }
      return null;
    },
    transformIndexHtml(html: string) {
      const iconPath = path.resolve(__dirname, 'public/icon.svg');
      const pngPath = path.resolve(__dirname, 'public/apple-touch-icon.png');
      let out = html;
      if (fs.existsSync(iconPath)) {
        const iconData = toDataUri(iconPath, 'image/svg+xml');
        out = out.replace('./icon.svg', iconData);
      }
      if (fs.existsSync(pngPath)) {
        const pngData = toDataUri(pngPath, 'image/png');
        out = out.replace('./apple-touch-icon.png', pngData);
      }
      return out;
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __CP2_STANDALONE__: JSON.stringify(true),
  },
  plugins: [
    inlineLocalAssetsPlugin(),
    react(),
    tailwindcss(),
    viteSingleFile({ removeViteModuleLoader: false }),
  ],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    outDir: 'standalone_dist',
    emptyOutDir: true,
    assetsInlineLimit: 100_000_000,
    cssCodeSplit: false,
    copyPublicDir: false,
  },
});
