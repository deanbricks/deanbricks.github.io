import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { site } from '../lib/site';

// The favicon follows the avatar: the photo (cropped to a circle), else the
// emoji, else the first letter of the author or site name.

const escapeXml = (s: string) =>
	s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);

async function photoBytes(image: string): Promise<Buffer | undefined> {
	try {
		if (/^https?:\/\//.test(image)) {
			const res = await fetch(image);
			return res.ok ? Buffer.from(await res.arrayBuffer()) : undefined;
		}
		return await readFile(join(process.cwd(), 'src/assets/brand', image));
	} catch {
		return undefined;
	}
}

async function photoFavicon(image: string): Promise<string | undefined> {
	const bytes = await photoBytes(image);
	if (!bytes) return undefined;
	try {
		const png = await sharp(bytes).resize(128, 128, { fit: 'cover' }).png().toBuffer();
		return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><clipPath id="c"><circle cx="64" cy="64" r="64"/></clipPath></defs><image href="data:image/png;base64,${png.toString('base64')}" width="128" height="128" clip-path="url(#c)"/></svg>`;
	} catch {
		return undefined;
	}
}

function emojiFavicon(emoji: string): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><text x="50" y="54" dominant-baseline="middle" text-anchor="middle" font-size="86">${escapeXml(emoji)}</text></svg>`;
}

function letterFavicon(letter: string): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#1c1c1c"/><text x="50" y="53" dominant-baseline="middle" text-anchor="middle" font-family="system-ui, sans-serif" font-size="56" font-weight="800" fill="#fafafa">${escapeXml(letter)}</text></svg>`;
}

export const GET: APIRoute = async () => {
	const { image, emoji } = site.avatar;
	const svg =
		(image && (await photoFavicon(image))) ||
		(emoji && emojiFavicon(emoji)) ||
		letterFavicon(Array.from((site.author || site.title).trim())[0] ?? 'B');
	return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });
};
