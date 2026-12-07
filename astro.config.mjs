import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

// For GitHub Pages set SITE_BASE=/repo-name (leave unset for username.github.io).
export default defineConfig({
  base: process.env.SITE_BASE || '/',
  trailingSlash: 'always',
  vite: { plugins: [tailwindcss()], preview: { allowedHosts: ['.ts.net'] } },
});
