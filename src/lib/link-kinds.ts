// Profile links by kind (GitHub, Instagram, 메일, …): which icon a link gets,
// and how a bare user name or address becomes a full link. Shared by the
// blog (profile icons) and the plugin (the link editor in 프로필 편집).

/**
 * Line icons for sites (24×24, stroke), as Lucide drew them: Obsidian's own
 * icon set no longer has them, so the plugin registers these, and the blog
 * draws them in Icon.astro. X is Tabler's (MIT).
 */
export const BRAND_ICONS = {
	instagram: '<rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',
	twitter: '<path d="M4 4l11.733 16h4.267l-11.733 -16z"/><path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772"/>',
	youtube:
		'<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
	linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>',
} as const;

export interface LinkKind {
	id: string;
	/** Shown in the editor and used as the link's name when none is given. */
	label: string;
	/** Icon name: Lucide's in Obsidian, the same name in the blog's Icon.astro. */
	icon: string;
	placeholder: string;
	/** Hosts that mark a link as this kind. */
	hosts: string[];
	/** Profile address for a bare user name, if the site has one. */
	profile?: (name: string) => string;
}

export const LINK_KINDS: LinkKind[] = [
	{ id: 'github', label: 'GitHub', icon: 'github', placeholder: 'https://github.com/사용자 또는 사용자 이름', hosts: ['github.com'], profile: (n) => `https://github.com/${n}` },
	{ id: 'instagram', label: 'Instagram', icon: 'instagram', placeholder: 'https://instagram.com/사용자 또는 사용자 이름', hosts: ['instagram.com'], profile: (n) => `https://www.instagram.com/${n}` },
	{ id: 'threads', label: 'Threads', icon: 'at-sign', placeholder: 'https://www.threads.com/@사용자 또는 사용자 이름', hosts: ['threads.net', 'threads.com'], profile: (n) => `https://www.threads.com/@${n}` },
	{ id: 'x', label: 'X', icon: 'twitter', placeholder: 'https://x.com/사용자 또는 사용자 이름', hosts: ['x.com', 'twitter.com'], profile: (n) => `https://x.com/${n}` },
	{ id: 'youtube', label: 'YouTube', icon: 'youtube', placeholder: 'https://www.youtube.com/@채널', hosts: ['youtube.com', 'youtu.be'], profile: (n) => `https://www.youtube.com/@${n}` },
	{ id: 'linkedin', label: 'LinkedIn', icon: 'linkedin', placeholder: 'https://www.linkedin.com/in/사용자', hosts: ['linkedin.com'], profile: (n) => `https://www.linkedin.com/in/${n}` },
	{ id: 'mail', label: '메일', icon: 'mail', placeholder: 'me@example.com', hosts: [] },
	{ id: 'rss', label: 'RSS', icon: 'rss', placeholder: 'https://example.com/rss.xml', hosts: [] },
	{ id: 'web', label: '웹사이트', icon: 'globe', placeholder: 'https://example.com', hosts: [] },
];

const byId = (id: string) => LINK_KINDS.find((k) => k.id === id) ?? LINK_KINDS[LINK_KINDS.length - 1];

function hostOf(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
	} catch {
		return '';
	}
}

/** The kind of a link, from its address. */
export function linkKind(url: string): LinkKind {
	const u = url.trim();
	if (/^mailto:/i.test(u)) return byId('mail');
	const host = hostOf(u);
	const kind = LINK_KINDS.find((k) => k.hosts.some((h) => host === h || host.endsWith(`.${h}`)));
	if (kind) return kind;
	if (/(\/rss|\/feed|\.xml)(\/|$|\?)/i.test(u)) return byId('rss');
	return byId('web');
}

export function linkKindById(id: string): LinkKind {
	return byId(id);
}

/**
 * What was typed, as a full link for that kind: an address gets mailto:, a
 * bare user name ("deanbricks", "@deanbricks") the site's profile address,
 * and a host without a scheme https://. Empty when nothing usable was typed.
 */
export function completeLink(kindId: string, input: string): string {
	const v = input.trim();
	if (!v) return '';
	if (/^(https?:|mailto:)/i.test(v)) return v;
	const kind = byId(kindId);
	if (kind.id === 'mail' || /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/.test(v)) return `mailto:${v}`;
	const name = v.replace(/^@/, '');
	// "@name" is always a user name; "name" too unless it looks like a host.
	if (kind.profile && /^[\w.-]+$/.test(name) && (v.startsWith('@') || !/\.[a-z]{2,}$/i.test(name))) return kind.profile(name);
	if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) return `https://${v}`;
	return '';
}
