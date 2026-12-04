// A GitHub-style contribution graph ("잔디"): one square per day, a column per
// week (Sunday on top), the last column holding today. Shared by the blog and
// the plugin; each side styles the .hm-* classes and the --hm-0…4 colors.
import { addDays, parseYmd, weekday } from './calendar-core';

/** Week columns ending with the week of `today`; days after today are ''. */
export function heatmapWeeks(today: string, weeks = 53): string[][] {
	let day = addDays(today, -weekday(today) - (weeks - 1) * 7);
	const cols: string[][] = [];
	for (let w = 0; w < weeks; w++) {
		const col: string[] = [];
		for (let i = 0; i < 7; i++) {
			col.push(day <= today ? day : '');
			day = addDays(day, 1);
		}
		cols.push(col);
	}
	return cols;
}

/** Month labels: [column, "3월"], skipping one that would crowd the previous label. */
export function monthLabels(cols: string[][]): [number, string][] {
	const out: [number, string][] = [];
	cols.forEach((col, i) => {
		const first = col.find((d) => d && d.endsWith('-01')) ?? (i === 0 ? col.find(Boolean) : undefined);
		if (!first) return;
		if (out.length && i - out[out.length - 1][0] < 3) {
			if (out.length === 1 && out[0][0] === 0) out.shift();
			else return;
		}
		out.push([i, `${parseYmd(first).getMonth() + 1}월`]);
	});
	return out;
}

export interface HeatmapOptions {
	/** day → value; a missing day is "nothing". */
	values: Record<string, number>;
	today: string;
	weeks?: number;
	level(value: number | undefined): number;
	tip(day: string, value: number | undefined): string;
	/** Makes a day a link. */
	href?(day: string, value: number | undefined): string | undefined;
	/** Makes a day clickable (plugin). */
	onPick?(day: string): void;
	/** Text at the left of the legend. */
	summary?: string;
	legend?: [string, string];
	/** Cells only: no month/day labels, no legend. */
	compact?: boolean;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text?: string) {
	const e = document.createElement(tag);
	e.className = cls;
	if (text) e.textContent = text;
	parent.append(e);
	return e;
}

export function renderHeatmap(root: HTMLElement, o: HeatmapOptions): void {
	root.classList.add('hm');
	root.classList.toggle('is-compact', !!o.compact);
	root.replaceChildren();
	const cols = heatmapWeeks(o.today, o.weeks ?? 53);
	root.style.setProperty('--hm-weeks', String(cols.length));

	const scroll = el('div', 'hm-scroll', root);
	const grid = el('div', 'hm-grid', scroll);
	const months = el('div', 'hm-months', grid);
	for (const [col, label] of monthLabels(cols)) {
		const m = el('span', '', months, label);
		m.style.gridColumn = String(col + 1);
	}
	const days = el('div', 'hm-days', grid);
	['', '월', '', '수', '', '금', ''].forEach((d) => el('span', '', days, d));
	const cells = el('div', 'hm-cells', grid);

	for (const col of cols) {
		for (const day of col) {
			const v = day ? o.values[day] : undefined;
			const link = day ? o.href?.(day, v) : undefined;
			const c = el(link ? 'a' : 'span', 'hm-cell', cells);
			if (!day) {
				c.classList.add('is-future');
				continue;
			}
			c.dataset.level = String(o.level(v));
			c.dataset.tip = o.tip(day, v);
			c.setAttribute('aria-label', c.dataset.tip);
			if (day === o.today) c.classList.add('is-today');
			if (link) (c as HTMLAnchorElement).href = link;
			else if (o.onPick) {
				c.classList.add('is-pickable');
				c.tabIndex = 0;
				c.setAttribute('role', 'button');
				c.addEventListener('click', () => o.onPick!(day));
				c.addEventListener('keydown', (e) => (e as KeyboardEvent).key === 'Enter' && o.onPick!(day));
			}
		}
	}

	const foot = el('div', 'hm-foot', root);
	el('span', 'hm-summary', foot, o.summary ?? '');
	const legend = el('span', 'hm-legend', foot);
	el('span', '', legend, o.legend?.[0] ?? '적음');
	for (let i = 0; i <= 4; i++) el('span', 'hm-cell', legend).dataset.level = String(i);
	el('span', '', legend, o.legend?.[1] ?? '많음');

	const tip = el('div', 'hm-tip', root);
	tip.setAttribute('role', 'tooltip');
	const showTip = (target: EventTarget | null) => {
		const c = (target as Element | null)?.closest?.<HTMLElement>('.hm-cells .hm-cell');
		if (!c?.dataset.tip) {
			tip.classList.remove('is-on');
			return;
		}
		tip.textContent = c.dataset.tip;
		const r = c.getBoundingClientRect();
		const base = root.getBoundingClientRect();
		tip.classList.add('is-on');
		const w = tip.offsetWidth;
		const x = Math.max(0, Math.min(base.width - w, r.left - base.left + r.width / 2 - w / 2));
		tip.style.left = `${x}px`;
		tip.style.top = `${r.top - base.top - tip.offsetHeight - 6}px`;
	};
	cells.addEventListener('pointerover', (e) => showTip(e.target));
	cells.addEventListener('focusin', (e) => showTip(e.target));
	cells.addEventListener('pointerleave', () => tip.classList.remove('is-on'));
	cells.addEventListener('focusout', () => tip.classList.remove('is-on'));

	// Start at the right end, where today is.
	requestAnimationFrame(() => {
		scroll.scrollLeft = scroll.scrollWidth;
	});
}
