// The blog's name can mark a part to stand out: "**dean**bricks" draws "dean"
// bold and "bricks" light in the header logo. Everywhere else (the browser tab,
// RSS, the footer) the name is plain text. Shared by the blog and the plugin.

export interface NamePart {
	text: string;
	strong: boolean;
}

/** The name in parts; marks only count when they come in pairs. */
export function nameParts(name: string): NamePart[] {
	const pieces = name.split('**');
	if (pieces.length < 3) return [{ text: name.replaceAll('**', ''), strong: false }];
	// An unpaired last ** is just dropped.
	return pieces.map((text, i) => ({ text, strong: i % 2 === 1 && i < pieces.length - (pieces.length % 2 === 0 ? 1 : 0) })).filter((p) => p.text);
}

/** Whether the name marks a part to stand out. */
export const hasMark = (name: string) => nameParts(name).some((p) => p.strong);

/** The name as plain text. */
export const plainName = (name: string) => name.replaceAll('**', '').trim();
