import type { APIRoute } from 'astro';
import { absolute } from '@/lib/urls';

// Search and answer engines may read everything. The file has an effect only at the root of a host.
export const GET: APIRoute = () => new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absolute('/sitemap.xml')}\nSitemap: ${absolute('/blog-sitemap.xml')}\n`);
