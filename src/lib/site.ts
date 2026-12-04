import { type CollectionEntry, getCollection } from 'astro:content';
import raw from '../site.config.json';
import { plainName } from './brand-name';

// src/site.config.json is written by the Obsidian plugin from its settings tab.
export interface SiteLink {
	label: string;
	url: string;
}
/**
 * One avatar drives the profile photo, the header logo and the favicon.
 * image: a file name in src/assets/brand/ (uploaded by the plugin) or an https URL.
 * emoji: shown as the avatar when there is no image, or as a badge on the photo.
 */
export interface SiteAvatar {
	image: string;
	emoji: string;
}
export interface SiteConfig {
	/** The name as plain text. */
	title: string;
	/** The name as written, where "**dean**bricks" makes "dean" stand out in the logo. */
	brand: string;
	description: string;
	author: string;
	avatar: SiteAvatar;
	links: SiteLink[];
	giscus: { repo: string; repoId: string; category: string; categoryId: string };
}

const loaded = raw as Partial<SiteConfig>;
const rawAvatar = (loaded.avatar ?? {}) as Partial<SiteAvatar>;
export const site: SiteConfig = {
	title: plainName(loaded.title ?? '') || '내 블로그',
	brand: (loaded.brand ?? loaded.title ?? '').trim() || '내 블로그',
	description: loaded.description || '',
	author: loaded.author || '',
	avatar: { image: (rawAvatar.image ?? '').trim(), emoji: (rawAvatar.emoji ?? '').trim() },
	links: Array.isArray(loaded.links) ? loaded.links.filter((l) => l && l.url) : [],
	giscus: { repo: '', repoId: '', category: '', categoryId: '', ...(loaded.giscus ?? {}) },
};

export const commentsEnabled = Boolean(
	site.giscus.repo && site.giscus.repoId && site.giscus.category && site.giscus.categoryId,
);

export type Post = CollectionEntry<'posts'>;
export type TimelineEntry = CollectionEntry<'timeline'>;
export type Project = CollectionEntry<'projects'>;

/** A path inside the site, with the base path ("/" or "/<repo>/") in front. */
export function url(path = ''): string {
	const base = import.meta.env.BASE_URL;
	return (base.endsWith('/') ? base : `${base}/`) + path.replace(/^\/+/, '');
}

export const postUrl = (post: Post) => url(`posts/${post.id}/`);

export function tagSlug(tag: string): string {
	return tag.normalize('NFC').trim().toLowerCase().replace(/[\s/]+/g, '-');
}
export const tagUrl = (tag: string) => url(`tags/${tagSlug(tag)}/`);

/** 2026.12.04 (dates are written without a time zone, so read them as UTC). */
export function formatDate(date: Date): string {
	const y = date.getUTCFullYear();
	const m = String(date.getUTCMonth() + 1).padStart(2, '0');
	const d = String(date.getUTCDate()).padStart(2, '0');
	return `${y}.${m}.${d}`;
}

/** 2026.12.04 09:30 — timeline entries keep the time they were written. */
export function formatDateTime(date: Date): string {
	const h = String(date.getUTCHours()).padStart(2, '0');
	const m = String(date.getUTCMinutes()).padStart(2, '0');
	return `${formatDate(date)} ${h}:${m}`;
}

/** Rough reading time for Korean text, about 500 characters a minute. */
export function readingMinutes(body = ''): number {
	const text = body
		.replace(/```[\s\S]*?```/g, ' ')
		.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/[#>*_`~\-|]/g, ' ')
		.replace(/\s+/g, '');
	return Math.max(1, Math.round(text.length / 500));
}

export async function getPosts(): Promise<Post[]> {
	const posts = await getCollection('posts');
	return posts.sort(
		(a, b) => b.data.date.valueOf() - a.data.date.valueOf() || a.data.title.localeCompare(b.data.title, 'ko'),
	);
}

/** Timeline entries, newest first. */
export async function getTimeline(): Promise<TimelineEntry[]> {
	const entries = await getCollection('timeline');
	return entries.sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf() || b.id.localeCompare(a.id));
}

export const projectUrl = (project: Project) => url(`projects/${project.id}/`);

const STATUS_ORDER = { active: 0, paused: 1, done: 2 } as const;

/** Projects: in progress first, then paused, then done; newest start first. */
export async function getProjects(): Promise<Project[]> {
	const projects = await getCollection('projects');
	return projects.sort(
		(a, b) =>
			STATUS_ORDER[a.data.status] - STATUS_ORDER[b.data.status] ||
			(b.data.start ?? '').localeCompare(a.data.start ?? '') ||
			a.data.title.localeCompare(b.data.title, 'ko'),
	);
}

/** A post's topics (주제); posts published before topics existed have tags. */
export const topicsOf = (post: Post): string[] => (post.data.topics.length ? post.data.topics : post.data.tags);
export const topicSlug = (name: string) => tagSlug(name);
export const topicUrl = (name: string) => url(`topics/${topicSlug(name)}/`);

export interface Topic {
	name: string;
	slug: string;
	/** Newest first. */
	posts: Post[];
	updated: Date;
}

/** Posts grouped by topic: the biggest first, then the most recently written to. */
export async function getTopics(): Promise<Topic[]> {
	const map = new Map<string, Topic>();
	for (const post of await getPosts()) {
		for (const name of topicsOf(post)) {
			const slug = topicSlug(name);
			const t = map.get(slug) ?? { name, slug, posts: [], updated: post.data.date };
			t.posts.push(post);
			if (post.data.date > t.updated) t.updated = post.data.date;
			map.set(slug, t);
		}
	}
	return [...map.values()].sort(
		(a, b) => b.posts.length - a.posts.length || b.updated.valueOf() - a.updated.valueOf() || a.name.localeCompare(b.name, 'ko'),
	);
}

export const seriesSlug = (name: string) => tagSlug(name);
export const seriesUrl = (name: string) => url(`series/${seriesSlug(name)}/`);

export interface Series {
	name: string;
	slug: string;
	/** In reading order. */
	posts: Post[];
	/** Projects (keys) its posts belong to. */
	projects: string[];
	updated: Date;
}

/** Posts grouped by their "series", each in reading order (seriesOrder, then date). */
export async function getSeries(): Promise<Series[]> {
	const map = new Map<string, Series>();
	for (const post of await getPosts()) {
		const name = post.data.series?.trim();
		if (!name) continue;
		const slug = seriesSlug(name);
		const s = map.get(slug) ?? { name, slug, posts: [], projects: [], updated: post.data.date };
		s.posts.push(post);
		if (post.data.project && !s.projects.includes(post.data.project)) s.projects.push(post.data.project);
		if (post.data.date > s.updated) s.updated = post.data.date;
		map.set(slug, s);
	}
	for (const s of map.values()) {
		s.posts.sort(
			(a, b) =>
				(a.data.seriesOrder ?? Number.MAX_SAFE_INTEGER) - (b.data.seriesOrder ?? Number.MAX_SAFE_INTEGER) ||
				a.data.date.valueOf() - b.data.date.valueOf(),
		);
	}
	return [...map.values()].sort((a, b) => b.updated.valueOf() - a.updated.valueOf());
}

/** "2026.12.04" from "2026-12-04". */
export const dotDate = (day: string) => day.replaceAll('-', '.');

export function collectTags(items: { data: { tags: string[] } }[]): { tag: string; slug: string; count: number }[] {
	const map = new Map<string, { tag: string; slug: string; count: number }>();
	for (const item of items) {
		for (const tag of item.data.tags) {
			const slug = tagSlug(tag);
			const entry = map.get(slug) ?? { tag, slug, count: 0 };
			entry.count += 1;
			map.set(slug, entry);
		}
	}
	return [...map.values()].sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ko'));
}
