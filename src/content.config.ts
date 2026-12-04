import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { COVER_COLORS } from './lib/cover';

// Files in src/content/posts are written by the Obsidian plugin
// ("GitHub Blog Publisher"). Edits made directly here are overwritten on the
// next sync.
const posts = defineCollection({
	loader: glob({
		base: './src/content/posts',
		pattern: '**/*.md',
		generateId: ({ entry }) => entry.replace(/\.md$/, ''),
	}),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			date: z.coerce.date(),
			updated: z.coerce.date().optional(),
			description: z.string().default(''),
			// 주제: what the post is about, several allowed. Older posts had tags instead.
			topics: z.array(z.string()).default([]),
			tags: z.array(z.string()).default([]),
			cover: image().optional(),
			// No cover photo: a colour and an emoji stand in for it.
			coverColor: z.enum(COVER_COLORS).optional(),
			coverEmoji: z.string().optional(),
			// First photo of the post, for the list when there is no cover.
			thumbnail: image().optional(),
			// A series groups posts in order; a project (its key) collects them on its page.
			series: z.string().optional(),
			seriesOrder: z.number().optional(),
			project: z.string().optional(),
		}),
});

// Short timeline entries (home page). Written by the plugin from notes with
// "type: timeline"; follow-ups are separated by "> [!thread] <time>" lines.
const timeline = defineCollection({
	loader: glob({
		base: './src/content/timeline',
		pattern: '**/*.md',
		generateId: ({ entry }) => entry.replace(/\.md$/, ''),
	}),
	schema: z.object({
		date: z.coerce.date(),
		emoji: z.string().default(''),
		tags: z.array(z.string()).default([]),
		project: z.string().optional(),
	}),
});

// Projects. Written by the plugin from notes with "type: project". The daily
// checks (달성도·진척도) and linked todos/events live in src/data/planner.json,
// matched by \`key\`.
const projects = defineCollection({
	loader: glob({
		base: './src/content/projects',
		pattern: '**/*.md',
		generateId: ({ entry }) => entry.replace(/\.md$/, ''),
	}),
	schema: ({ image }) =>
		z.object({
			title: z.string(),
			key: z.string(),
			emoji: z.string().default(''),
			color: z.enum(['blue', 'green', 'orange', 'red', 'purple', 'teal', 'yellow', 'gray']).optional(),
			status: z.enum(['active', 'paused', 'done']).default('active'),
			start: z.string().optional(),
			due: z.string().optional(),
			description: z.string().default(''),
			tags: z.array(z.string()).default([]),
			cover: image().optional(),
		}),
});

export const collections = { posts, timeline, projects };
