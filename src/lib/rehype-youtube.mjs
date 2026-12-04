// Turns a linked thumbnail that points to YouTube into a light video embed:
//
//   [![Video title](../../assets/media/yt-ID.jpg)](https://www.youtube.com/watch?v=ID&t=30)
//
// The plugin writes that Markdown on publish, with the thumbnail downloaded and
// cropped to 16:9, so Astro optimizes it like any other image. The page loads
// no YouTube code until the reader presses play (script in Base.astro).

const YT_HOSTS = /^(?:www\.|m\.)?(?:youtube\.com|youtu\.be|youtube-nocookie\.com)$/;

export function parseYouTube(href) {
	let u;
	try {
		u = new URL(href);
	} catch {
		return null;
	}
	if (!YT_HOSTS.test(u.hostname)) return null;
	let id = null;
	if (u.hostname.endsWith('youtu.be')) id = u.pathname.slice(1).split('/')[0];
	else if (u.pathname === '/watch') id = u.searchParams.get('v');
	else {
		const m = /^\/(?:embed|shorts|live|v)\/([\w-]{11})/.exec(u.pathname);
		if (m) id = m[1];
	}
	if (!id || !/^[\w-]{11}$/.test(id)) return null;
	const t = u.searchParams.get('t') || u.searchParams.get('start') || '';
	return { id, start: toSeconds(t), shorts: u.pathname.startsWith('/shorts/') };
}

function toSeconds(t) {
	if (!t) return 0;
	if (/^\d+$/.test(t)) return Number(t);
	const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(t);
	return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
}

const isBlank = (n) => n.type === 'text' && !n.value.trim();

export function rehypeYouTube() {
	return (tree) => visit(tree);
}

function visit(node) {
	if (!node.children) return;
	node.children = node.children.map((child) => {
		const replaced = child.type === 'element' && child.tagName === 'p' ? fromParagraph(child) : null;
		if (replaced) return replaced;
		visit(child);
		return child;
	});
}

function fromParagraph(p) {
	const kids = p.children.filter((n) => !isBlank(n));
	if (kids.length !== 1) return null;
	const a = kids[0];
	if (a.type !== 'element' || a.tagName !== 'a') return null;
	const yt = parseYouTube(String(a.properties?.href ?? ''));
	if (!yt) return null;
	const inner = a.children.filter((n) => !isBlank(n));
	if (inner.length !== 1 || inner[0].type !== 'element' || inner[0].tagName !== 'img') return null;
	const img = inner[0];
	const title = String(img.properties?.alt ?? '').replace(/^▶\s*/, '') || 'YouTube 동영상';

	a.properties = {
		...a.properties,
		className: ['yt-poster'],
		target: '_blank',
		rel: 'noopener',
		ariaLabel: `YouTube 동영상 재생: ${title}`,
	};
	a.children = [
		img,
		{
			type: 'element',
			tagName: 'span',
			properties: { className: ['yt-play'], ariaHidden: 'true' },
			children: [],
		},
	];
	return {
		type: 'element',
		tagName: 'figure',
		properties: {
			className: ['yt', ...(yt.shorts ? ['yt-shorts'] : [])],
			dataYt: yt.id,
			dataStart: String(yt.start),
			dataTitle: title,
		},
		children: [
			a,
			{ type: 'element', tagName: 'figcaption', properties: {}, children: [{ type: 'text', value: title }] },
		],
	};
}
