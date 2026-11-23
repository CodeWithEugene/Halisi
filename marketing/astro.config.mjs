// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

import vercel from '@astrojs/vercel';

export default defineConfig({
  site: 'https://halisi.codewitheugene.top',
  trailingSlash: 'never',
  build: { format: 'file' },

  integrations: [
    sitemap({
      filter: (page) => !/\/(app|api|404|500)(\/|$)/.test(new URL(page).pathname),
      i18n: { defaultLocale: 'en', locales: { en: 'en', sw: 'sw' } },
    }),
  ],

  markdown: { shikiConfig: { themes: { light: 'github-light', dark: 'github-dark' }, defaultColor: false } },
  server: { port: Number(process.env.SITE_PORT ?? 4321), host: '127.0.0.1' },
  // Dev only: one origin like production (marketing /, web app /app, API /api), which passkeys need.
  vite: { server: { proxy: { '/app': { target: `http://localhost:${process.env.APP_PORT ?? 5173}`, ws: true }, '/api': `http://localhost:${process.env.API_PORT ?? 8787}` } } },
  adapter: vercel(),
});