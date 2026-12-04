// @ts-check
import sitemap from '@astrojs/sitemap';
import { defineConfig } from 'astro/config';
import { rehypeBaseLinks } from './src/lib/rehype-base-links.mjs';
import { remarkCallouts } from './src/lib/remark-callouts.mjs';
import { remarkThread } from './src/lib/remark-thread.mjs';
import { rehypeYouTube } from './src/lib/rehype-youtube.mjs';

// Dates in notes are written as wall-clock time ("2026-12-04T09:30"). Reading
// them as UTC everywhere keeps the time as written, on a laptop or in CI.
process.env.TZ = 'UTC';

// GitHub Actions passes SITE and BASE (from actions/configure-pages), so the same
// code works for <user>.github.io (base "/") and project sites (base "/<repo>/").
const site = process.env.SITE || 'http://localhost:4321';
const trimmed = (process.env.BASE || '').replace(/^\/+|\/+$/g, '');
const base = trimmed ? `/${trimmed}/` : '/';

export default defineConfig({
	site,
	base,
	trailingSlash: 'ignore',
	integrations: [sitemap()],
	markdown: {
		remarkPlugins: [remarkThread, remarkCallouts],
		rehypePlugins: [rehypeYouTube, [rehypeBaseLinks, { base }]],
		remarkRehype: { footnoteLabel: '각주', footnoteBackLabel: '본문으로 돌아가기' },
		shikiConfig: {
			themes: { light: 'github-light', dark: 'github-dark' },
			wrap: false,
		},
	},
});
