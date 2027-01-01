const paths = ['', 'about/', 'contact/', 'pricing/', 'book/'];

export function GET({ site }) {
  const urls = ['', 'pl/'].flatMap((lang) => paths.map((path) => `<url><loc>${new URL(lang + path, site).href}</loc></url>`));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join('')}</urlset>`,
    { headers: { 'Content-Type': 'application/xml' } });
}
