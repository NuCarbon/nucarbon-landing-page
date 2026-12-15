// @ts-check
import { defineConfig, fontProviders } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import netlify from '@astrojs/netlify';

// https://astro.build/config
export default defineConfig({
  adapter: netlify(),
  site: 'https://nucarbon.com.br',
  fonts: [
    // Required by Google's sign-in button guidelines; downloaded and self-hosted at build time.
    {
      provider: fontProviders.google(),
      name: 'Google Sans',
      cssVariable: '--font-google-sans',
      weights: [500],
      styles: ['normal'],
      subsets: ['latin', 'latin-ext'],
    },
    {
      provider: fontProviders.local(),
      name: 'Kollektif',
      cssVariable: '--font-kollektif',
      options: {
        variants: [
          {
            src: ['./src/assets/fonts/kollektif/Kollektif.ttf'],
            weight: 400,
            style: 'normal',
          },
          {
            src: ['./src/assets/fonts/kollektif/Kollektif-Bold.ttf'],
            weight: 700,
            style: 'normal',
          },
        ],
      },
    },
  ],
  integrations: [
    sitemap({
      // Shared results and share images under /calculadora/ are not indexed; the calculator and
      // its explainer page are.
      filter: (page) =>
        !page.includes('/app') &&
        !page.includes('/entrar') &&
        !page.includes('/checkout') &&
        !page.includes('/certificados') &&
        !/^\/calculadora\/(resultado\/|.+\.png$)/.test(new URL(page).pathname),
    }),
  ],
  vite: {
    // Lets src/server/share-image-assets.ts inline the resvg binary with `?inline`.
    assetsInclude: ['**/@resvg/resvg-wasm/index_bg.wasm'],
  },
  devToolbar: {
    enabled: false,
  },
});
