// Timeline follow-ups ("이어쓰기"). In the note, each follow-up starts with a
// one-line callout:
//
//   > [!thread] 2026-12-04 13:20
//
//   The follow-up, in ordinary Markdown.
//
// This plugin groups everything after such a line (until the next one) into
// <section class="tl-thread"> with a time header, so it reads like a reply.

const MARKER = /^\[!thread\][+-]?[ \t]*(.*)$/i;

function markerOf(node) {
	if (node.type !== 'blockquote' || node.children.length !== 1) return null;
	const p = node.children[0];
	if (p.type !== 'paragraph' || p.children.length !== 1 || p.children[0].type !== 'text') return null;
	const m = MARKER.exec(p.children[0].value.trim());
	return m ? m[1].trim() : null;
}

/** "2026-12-04 13:20" / "2026-12-04T13:20" → "2026.12.04 13:20" (no time zone math). */
function label(stamp) {
	const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2}))?/.exec(stamp);
	if (!m) return stamp;
	return `${m[1]}.${m[2]}.${m[3]}${m[4] ? ` ${m[4].padStart(2, '0')}:${m[5]}` : ''}`;
}

export function remarkThread() {
	return (tree) => {
		const out = [];
		let section = null;
		for (const node of tree.children) {
			const stamp = markerOf(node);
			if (stamp !== null) {
				section = {
					type: 'thread',
					data: { hName: 'section', hProperties: { className: ['tl-thread'] } },
					children: [
						{
							type: 'threadHead',
							data: { hName: 'div', hProperties: { className: ['tl-thread-head'] } },
							children: [
								{
									type: 'threadTime',
									data: { hName: 'time', hProperties: { dateTime: stamp.replace(' ', 'T') } },
									children: [{ type: 'text', value: label(stamp) }],
								},
							],
						},
					],
				};
				out.push(section);
				continue;
			}
			if (section && node.type !== 'definition' && node.type !== 'footnoteDefinition') section.children.push(node);
			else out.push(node);
		}
		tree.children = out;
	};
}
