import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import react from '@astrojs/react';
import { fileURLToPath } from 'node:url';

const here = (path) => fileURLToPath(new URL(path, import.meta.url));

// For GitHub Pages set SITE_BASE=/repo-name (leave unset for username.github.io).
export default defineConfig({
  site: 'https://elwik84-prog.github.io',
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  integrations: [react()],
  vite: { plugins: [tailwindcss()], resolve: { alias: { '@inertiajs/react': here('./src/pb/inertia.js'), '@': here('./src/pb') } }, preview: { allowedHosts: ['.ts.net'] } },
});
