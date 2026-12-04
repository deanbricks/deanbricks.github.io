import type { ImageMetadata } from 'astro';
import { site } from './site';

// The avatar is the site's single brand mark: profile photo, header logo and
// favicon (src/pages/favicon.svg.ts) all come from here.
const brandFiles = import.meta.glob<{ default: ImageMetadata }>(
	'../assets/brand/*.{png,jpg,jpeg,webp,avif,gif,svg}',
	{ eager: true },
);

export type AvatarMark =
	| { kind: 'image'; src: ImageMetadata }
	| { kind: 'url'; src: string }
	| { kind: 'emoji'; emoji: string }
	| { kind: 'initial'; letter: string };

function localImage(name: string): ImageMetadata | undefined {
	const hit = Object.entries(brandFiles).find(([path]) => path.endsWith(`/${name}`));
	return hit?.[1].default;
}

export function avatarMark(): AvatarMark {
	const { image, emoji } = site.avatar;
	if (image) {
		if (/^https?:\/\//.test(image)) return { kind: 'url', src: image };
		const local = localImage(image);
		if (local) return { kind: 'image', src: local };
	}
	if (emoji) return { kind: 'emoji', emoji };
	const name = site.author || site.title;
	return { kind: 'initial', letter: Array.from(name.trim())[0] ?? 'B' };
}

/** The emoji shown as a badge on the profile photo (only when there is a photo). */
export function avatarBadge(): string | undefined {
	const mark = avatarMark();
	return (mark.kind === 'image' || mark.kind === 'url') && site.avatar.emoji ? site.avatar.emoji : undefined;
}
