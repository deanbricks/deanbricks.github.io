// A post's cover when it has no photo: a colour and an emoji, chosen in the
// plugin's 글쓰기 page ("coverColor", "coverEmoji" in the note) and drawn by
// the blog (post page, lists) and the plugin alike. The colours are the
// Things 3 hues of global.css.

export const COVER_COLORS = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'gray'] as const;
export type CoverColor = (typeof COVER_COLORS)[number];

export const COVER_COLOR_NAMES: Record<CoverColor, string> = {
	red: '빨강',
	orange: '주황',
	yellow: '노랑',
	green: '초록',
	teal: '청록',
	blue: '파랑',
	purple: '보라',
	gray: '회색',
};

export function isCoverColor(v: unknown): v is CoverColor {
	return typeof v === 'string' && (COVER_COLORS as readonly string[]).includes(v);
}

/** The CSS colour of a cover colour (gray, or anything unknown, is the muted grey). */
export function coverTint(color: unknown): string {
	return isCoverColor(color) && color !== 'gray' ? `var(--hue-${color})` : 'var(--muted)';
}
