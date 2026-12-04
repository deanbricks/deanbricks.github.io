// Prefixes root-relative links and media ("/posts/x/", "/media/a.gif") in
// Markdown with the site's base path, so the same Markdown works on
// <user>.github.io and on <user>.github.io/<repo>/.

const ATTRS = ['href', 'src', 'poster'];

/** @param {{ base?: string }} [options] */
export function rehypeBaseLinks(options = {}) {
	const base = (options.base || '/').replace(/\/+$/, '');
	return (tree) => {
		if (!base) return;
		walk(tree, base);
	};
}

function walk(node, base) {
	if (node.type === 'element' && node.properties) {
		for (const attr of ATTRS) {
			const value = node.properties[attr];
			if (typeof value !== 'string') continue;
			if (!value.startsWith('/') || value.startsWith('//')) continue;
			if (value === base || value.startsWith(base + '/')) continue;
			node.properties[attr] = base + value;
		}
	}
	if (node.children) for (const child of node.children) walk(child, base);
}
