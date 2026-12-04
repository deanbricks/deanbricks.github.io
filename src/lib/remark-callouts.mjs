// Turns Obsidian callouts into styled blocks:
//
//   > [!tip] Optional title        > [!faq]- Foldable (closed)
//   > Body text                    > Body text
//
// No dependencies: it edits the mdast tree directly and uses data.hName so
// mdast-util-to-hast renders the right elements.

const ALIASES = {
	note: 'note',
	info: 'info',
	todo: 'info',
	abstract: 'abstract',
	summary: 'abstract',
	tldr: 'abstract',
	tip: 'tip',
	hint: 'tip',
	important: 'tip',
	success: 'success',
	check: 'success',
	done: 'success',
	question: 'question',
	help: 'question',
	faq: 'question',
	warning: 'warning',
	caution: 'warning',
	attention: 'warning',
	failure: 'danger',
	fail: 'danger',
	missing: 'danger',
	danger: 'danger',
	error: 'danger',
	bug: 'danger',
	example: 'example',
	quote: 'quote',
	cite: 'quote',
};

const MARKER = /^\[!([\w-]+)\]([+-]?)[ \t]*/;

export function remarkCallouts() {
	return (tree) => walk(tree);
}

function walk(node) {
	if (!node.children) return;
	for (const child of node.children) walk(child);
	if (node.type === 'blockquote') convert(node);
}

function convert(node) {
	const first = node.children[0];
	if (!first || first.type !== 'paragraph') return;
	const head = first.children[0];
	if (!head || head.type !== 'text') return;
	const m = MARKER.exec(head.value);
	if (!m) return;

	const rawType = m[1].toLowerCase();
	const type = ALIASES[rawType] || 'note';
	const fold = m[2];
	head.value = head.value.slice(m[0].length);

	// The title runs until the first line break of the first paragraph.
	const titleNodes = [];
	let rest = [];
	const inline = first.children;
	for (let i = 0; i < inline.length; i++) {
		const c = inline[i];
		if (c.type === 'break') {
			rest = inline.slice(i + 1);
			break;
		}
		if (c.type === 'text' && c.value.includes('\n')) {
			const at = c.value.indexOf('\n');
			const before = c.value.slice(0, at);
			const after = c.value.slice(at + 1);
			if (before) titleNodes.push({ type: 'text', value: before });
			rest = [...(after ? [{ type: 'text', value: after }] : []), ...inline.slice(i + 1)];
			break;
		}
		titleNodes.push(c);
	}
	const hasTitle = titleNodes.some((n) => n.type !== 'text' || n.value.trim());
	const title = hasTitle
		? titleNodes
		: [{ type: 'text', value: rawType.charAt(0).toUpperCase() + rawType.slice(1) }];

	const body = [];
	if (rest.length) body.push({ type: 'paragraph', children: rest });
	body.push(...node.children.slice(1));

	const titleNode = {
		type: 'calloutTitle',
		data: { hName: fold ? 'summary' : 'div', hProperties: { className: ['callout-title'] } },
		children: title,
	};
	const bodyNode = {
		type: 'calloutBody',
		data: { hName: 'div', hProperties: { className: ['callout-body'] } },
		children: body,
	};

	node.type = 'callout';
	node.children = body.length ? [titleNode, bodyNode] : [titleNode];
	node.data = {
		hName: fold ? 'details' : 'div',
		hProperties: {
			className: ['callout'],
			dataCallout: type,
			...(fold === '+' ? { open: true } : {}),
		},
	};
}
