// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import vercel from '@astrojs/vercel';

// https://astro.build/config
export default defineConfig({
	// Trip ids live in the URL (/abc123/edit) and are created at runtime,
	// so the trip pages have to be rendered on demand rather than at build time.
	output: 'server',
	adapter: vercel(),
	integrations: [preact()],
	devToolbar: { enabled: false },
});
