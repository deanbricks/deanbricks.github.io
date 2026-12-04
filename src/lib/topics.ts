// Topics (주제) of a post: a few words each, spaces allowed ("마음 공부"),
// unlike tags. Shared by the plugin (글쓰기 page, publishing) and the blog.

/** Topics as written in a note (a list, or one line split on commas), cleaned up and without repeats. */
export function normalizeTopics(value: unknown): string[] {
	const raw = Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [];
	const out: string[] = [];
	const seen = new Set<string>();
	for (const v of raw) {
		if (typeof v !== 'string' && typeof v !== 'number') continue;
		const t = String(v).normalize('NFC').replace(/^#+/, '').replace(/\s+/g, ' ').trim();
		const key = t.toLowerCase();
		if (!t || seen.has(key)) continue;
		seen.add(key);
		out.push(t);
	}
	return out;
}
