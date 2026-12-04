import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getPosts, postUrl, site, topicsOf } from '../lib/site';

export async function GET(context: APIContext) {
	const posts = await getPosts();
	return rss({
		title: site.title,
		description: site.description || site.title,
		site: new URL(import.meta.env.BASE_URL, context.site ?? 'http://localhost:4321').href,
		items: posts.map((post) => ({
			title: post.data.title,
			description: post.data.description,
			pubDate: post.data.date,
			categories: topicsOf(post),
			link: postUrl(post),
		})),
		customData: '<language>ko</language>',
	});
}
