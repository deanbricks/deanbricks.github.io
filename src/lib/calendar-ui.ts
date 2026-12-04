// The calendar widget: a month grid and a day time-block view you can switch
// between. Shared by the blog (read-only) and the Obsidian plugin, which
// passes the on* callbacks to create items by clicking or dragging.
// Plain DOM; each side styles the .cal-* classes with its own tokens.
import {
	addDays,
	addMonths,
	type CalColor,
	type CalItem,
	DEFAULT_COLOR,
	type DayBlock,
	fromMinutes,
	hiddenPerDay,
	koreanDay,
	koreanMonth,
	koreanTime,
	layoutDay,
	layoutWeek,
	monthKey,
	monthWeeks,
	parseYmd,
	timeLabel,
	timeRange,
	WEEKDAYS,
	ymd,
} from './calendar-core';
import { slidingPill } from './pill';

export type CalView = 'month' | 'day';

export interface CalendarOptions {
	items(): CalItem[];
	today?(): string;
	view?: CalView;
	cursor?: string;
	/** Item rows drawn per week before "+N". */
	maxLanes?: number;
	/** Pixels per hour in the day view. */
	hourHeight?: number;
	/** Click or drag across days in the month grid. Without it, a click opens the day. */
	onSelectDays?(from: string, to: string): void;
	/** Click or drag on the day's time grid (start/end in minutes). */
	onSelectTime?(day: string, start: number, end: number): void;
	/** Click on an item. Without it, the item's day opens. */
	onOpenItem?(item: CalItem, day: string): void;
	onToggleTodo?(item: CalItem): void;
	onChange?(view: CalView, cursor: string): void;
	/** Fills the right end of the header (e.g. "+ 일정" buttons). */
	actions?(el: HTMLElement): void;
	/** The project an item belongs to: its emoji goes before the title, its color is the default. */
	project?(id: string): ProjectBadge | undefined;
}

export interface ProjectBadge {
	title: string;
	emoji?: string;
	color?: CalColor;
}

export interface CalendarController {
	readonly view: CalView;
	readonly cursor: string;
	show(view: CalView, cursor?: string): void;
	refresh(): void;
	destroy(): void;
}

const SLOT = 30;
const DAY_MIN = 24 * 60;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', parent?: HTMLElement, text?: string) {
	const el = document.createElement(tag);
	if (cls) el.className = cls;
	if (text !== undefined) el.textContent = text;
	parent?.append(el);
	return el;
}

function btn(cls: string, parent: HTMLElement, text: string, label?: string) {
	const b = h('button', cls, parent, text);
	b.type = 'button';
	if (label) b.setAttribute('aria-label', label);
	return b;
}


interface SelectHandlers<T> {
	pick(x: number, y: number): T | null;
	preview(a: T, b: T): void;
	commit(a: T, b: T, dragged: boolean): void;
	clear(): void;
	ignore(target: Element): boolean;
}

/**
 * Click or drag to select. Mouse and pen drag right away; on touch a tap
 * selects one slot and a long press starts a drag, so scrolling still works.
 */
function bindSelect<T>(el: HTMLElement, hs: SelectHandlers<T>) {
	type State = { id: number; a: T; b: T; x: number; y: number; touch: boolean; active: boolean; dragged: boolean; timer?: number };
	let st: State | null = null;
	const stop = () => {
		if (st?.timer) clearTimeout(st.timer);
		st = null;
		hs.clear();
	};
	el.addEventListener('pointerdown', (e) => {
		if (e.button !== 0 || hs.ignore(e.target as Element)) return;
		const a = hs.pick(e.clientX, e.clientY);
		if (a === null) return;
		const touch = e.pointerType === 'touch';
		st = { id: e.pointerId, a, b: a, x: e.clientX, y: e.clientY, touch, active: !touch, dragged: false };
		if (touch) {
			const s = st;
			s.timer = window.setTimeout(() => {
				if (st !== s) return;
				s.active = true;
				hs.preview(s.a, s.a);
				navigator.vibrate?.(8);
			}, 350);
		} else {
			e.preventDefault();
			el.setPointerCapture(e.pointerId);
			hs.preview(a, a);
		}
	});
	el.addEventListener('pointermove', (e) => {
		if (!st || e.pointerId !== st.id) return;
		if (!st.active) {
			if (Math.hypot(e.clientX - st.x, e.clientY - st.y) > 8) stop();
			return;
		}
		const b = hs.pick(e.clientX, e.clientY);
		if (b === null || b === st.b) return;
		st.b = b;
		st.dragged = true;
		hs.preview(st.a, b);
	});
	el.addEventListener('pointerup', (e) => {
		if (!st || e.pointerId !== st.id) return;
		const s = st;
		stop();
		if (s.touch && !s.active && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 8) return;
		hs.commit(s.a, s.b, s.dragged);
	});
	el.addEventListener('pointercancel', stop);
	// Once a touch drag is on, keep the page from scrolling under the finger.
	el.addEventListener('touchmove', (e) => st?.active && e.cancelable && e.preventDefault(), { passive: false });
	el.addEventListener('contextmenu', (e) => st && e.preventDefault());
}

export function renderCalendar(root: HTMLElement, opts: CalendarOptions): CalendarController {
	const today = () => opts.today?.() ?? ymd(new Date());
	const maxLanes = opts.maxLanes ?? 3;
	const hh = opts.hourHeight ?? 48;
	let view: CalView = opts.view ?? 'month';
	let cursor = opts.cursor ?? today();
	let shownToday = today();
	let nowEl: HTMLElement | null = null;

	const badge = (item: CalItem) => (item.project ? opts.project?.(item.project) : undefined);
	const colorOf = (item: CalItem) => `var(--cal-${item.color ?? badge(item)?.color ?? DEFAULT_COLOR[item.kind]})`;
	const titleOf = (item: CalItem) => {
		const e = badge(item)?.emoji;
		return e ? `${e} ${item.title}` : item.title;
	};
	const describe = (item: CalItem) => {
		const when = item.endDate ? `${koreanDay(item.date)} – ${koreanDay(item.endDate)}` : koreanDay(item.date);
		const time = timeLabel(item);
		const kind = item.kind === 'todo' ? (item.done ? '할일 · 완료' : '할일') : '일정';
		const project = badge(item);
		return `${item.title}\n${when}${time ? ` ${time}` : ''}\n${kind}${project ? ` · ${project.title}` : ''}`;
	};

	root.classList.add('cal');
	root.replaceChildren();
	const head = h('div', 'cal-head', root);
	const nav = h('div', 'cal-nav', head);
	const label = h('h3', 'cal-label', nav);
	const prev = btn('cal-icon', nav, '‹', '이전');
	const next = btn('cal-icon', nav, '›', '다음');
	const todayBtn = btn('cal-today', nav, '오늘');
	const tools = h('div', 'cal-tools', head);
	const seg = h('div', 'cal-seg', tools);
	seg.setAttribute('role', 'group');
	seg.setAttribute('aria-label', '보기');
	const monthBtn = btn('', seg, '월간');
	const dayBtn = btn('', seg, '일간');
	slidingPill(seg);
	if (opts.actions) opts.actions(h('div', 'cal-actions', tools));
	const body = h('div', 'cal-body', root);

	prev.onclick = () => show(view, view === 'month' ? addMonths(cursor, -1) : addDays(cursor, -1));
	next.onclick = () => show(view, view === 'month' ? addMonths(cursor, 1) : addDays(cursor, 1));
	todayBtn.onclick = () => show(view, today());
	monthBtn.onclick = () => show('month');
	dayBtn.onclick = () => show('day');

	function show(v: CalView, c = cursor) {
		view = v;
		cursor = c;
		draw();
		opts.onChange?.(view, cursor);
	}

	function draw() {
		shownToday = today();
		root.classList.toggle('is-month', view === 'month');
		root.classList.toggle('is-day', view === 'day');
		label.textContent = view === 'month' ? koreanMonth(cursor) : koreanDay(cursor, monthKey(cursor).slice(0, 4) !== shownToday.slice(0, 4));
		monthBtn.setAttribute('aria-pressed', String(view === 'month'));
		dayBtn.setAttribute('aria-pressed', String(view === 'day'));
		todayBtn.disabled = view === 'month' ? monthKey(cursor) === monthKey(shownToday) : cursor === shownToday;
		nowEl = null;
		body.replaceChildren();
		if (view === 'month') drawMonth();
		else drawDay();
	}

	function itemEl(item: CalItem, day: string): HTMLElement {
		const range = timeRange(item);
		const el = h('div', `cal-item cal-${item.kind}`);
		el.classList.toggle('is-bar', item.kind === 'event' && !range);
		el.classList.toggle('is-timed', !!range);
		el.classList.toggle('is-done', !!item.done);
		el.style.setProperty('--c', colorOf(item));
		el.title = describe(item);
		el.tabIndex = 0;
		el.setAttribute('role', 'button');
		if (item.kind === 'todo') check(el, item);
		else if (range) h('span', 'cal-dot', el);
		if (range) h('span', 'cal-time', el, fromMinutes(range.start));
		h('span', 'cal-text', el, titleOf(item));
		const open = () => (opts.onOpenItem ? opts.onOpenItem(item, day) : view === 'month' ? show('day', day) : undefined);
		el.addEventListener('click', open);
		el.addEventListener('keydown', (e) => e.key === 'Enter' && open());
		return el;
	}

	function check(parent: HTMLElement, item: CalItem) {
		const c = h('span', 'cal-check', parent);
		c.setAttribute('role', 'checkbox');
		c.setAttribute('aria-checked', String(!!item.done));
		c.setAttribute('aria-label', item.done ? '완료 취소' : '완료');
		if (!opts.onToggleTodo) return;
		c.classList.add('is-clickable');
		c.addEventListener('click', (e) => {
			e.stopPropagation();
			opts.onToggleTodo!(item);
		});
	}

	function drawMonth() {
		const items = opts.items();
		const month = monthKey(cursor);
		const wrap = h('div', 'cal-month', body);
		const dow = h('div', 'cal-dow', wrap);
		WEEKDAYS.forEach((w, i) => h('div', i === 0 ? 'is-sun' : i === 6 ? 'is-sat' : '', dow, w));
		const weeksEl = h('div', 'cal-weeks', wrap);
		for (const week of monthWeeks(cursor)) {
			const { slots } = layoutWeek(items, week);
			const hidden = hiddenPerDay(slots, maxLanes);
			const weekEl = h('div', 'cal-week', weeksEl);
			const bg = h('div', 'cal-week-bg', weekEl);
			const fg = h('div', 'cal-week-fg', weekEl);
			week.forEach((d, i) => {
				const cell = h('div', 'cal-cell', bg);
				cell.dataset.date = d;
				cell.classList.toggle('is-other', monthKey(d) !== month);
				cell.classList.toggle('is-today', d === shownToday);
				const num = btn('cal-daynum', fg, String(parseYmd(d).getDate()), `${koreanDay(d)} 시간표`);
				num.style.gridColumn = String(i + 1);
				num.classList.toggle('is-other', monthKey(d) !== month);
				num.classList.toggle('is-today', d === shownToday);
				num.classList.toggle('is-sun', i === 0);
				num.classList.toggle('is-sat', i === 6);
				num.onclick = () => show('day', d);
			});
			for (const s of slots) {
				if (s.lane >= maxLanes) continue;
				const el = itemEl(s.item, s.before ? week[0] : s.item.date);
				el.style.gridColumn = `${s.col + 1} / span ${s.span}`;
				el.style.gridRow = String(s.lane + 2);
				el.classList.toggle('from-before', s.before);
				el.classList.toggle('to-after', s.after);
				fg.append(el);
			}
			hidden.forEach((n, i) => {
				if (!n) return;
				const more = btn('cal-more', fg, `+${n}`, `${koreanDay(week[i])} 일정 ${n}개 더 보기`);
				more.style.gridColumn = String(i + 1);
				more.style.gridRow = String(maxLanes + 2);
				more.onclick = () => show('day', week[i]);
			});
		}

		const cells = () => weeksEl.querySelectorAll<HTMLElement>('.cal-cell');
		if (!opts.onSelectDays) {
			weeksEl.addEventListener('click', (e) => {
				const cell = (e.target as Element).closest<HTMLElement>('.cal-cell');
				if (cell?.dataset.date) show('day', cell.dataset.date);
			});
			return;
		}
		weeksEl.classList.add('is-selectable');
		bindSelect<string>(weeksEl, {
			ignore: (t) => !!t.closest('.cal-item, .cal-daynum, .cal-more'),
			pick: (x, y) => document.elementFromPoint(x, y)?.closest<HTMLElement>('.cal-cell')?.dataset.date ?? null,
			preview: (a, b) => {
				const [lo, hi] = a < b ? [a, b] : [b, a];
				for (const c of cells()) c.classList.toggle('is-sel', c.dataset.date! >= lo && c.dataset.date! <= hi);
			},
			clear: () => {
				for (const c of cells()) c.classList.remove('is-sel');
			},
			commit: (a, b) => {
				const [lo, hi] = a < b ? [a, b] : [b, a];
				opts.onSelectDays!(lo, hi);
			},
		});
	}

	function drawDay() {
		const { allDay, blocks } = layoutDay(opts.items(), cursor);
		const wrap = h('div', 'cal-dayview', body);

		const ad = h('div', 'cal-allday', wrap);
		h('div', 'cal-gutter', ad, '종일');
		const adItems = h('div', 'cal-allday-items', ad);
		for (const item of allDay) adItems.append(itemEl(item, cursor));
		if (!allDay.length) h('span', 'cal-hint', adItems, opts.onSelectTime ? '시간표를 클릭하거나 끌어서 할일을 만들어요' : '');

		const scroll = h('div', 'cal-day-scroll', wrap);
		const grid = h('div', 'cal-day-grid', scroll);
		grid.style.setProperty('--hh', `${hh}px`);
		const hours = h('div', 'cal-hours', grid);
		for (let i = 0; i < 24; i++) h('div', 'cal-hour', hours, i ? koreanTime(i * 60) : '');
		const lane = h('div', 'cal-lane', grid);
		for (const b of blocks) lane.append(blockEl(b));

		if (cursor === shownToday) {
			nowEl = h('div', 'cal-now', lane);
			placeNow();
		}

		const first = blocks.length ? blocks[0].start : null;
		const now = new Date();
		const focus = cursor === shownToday ? now.getHours() * 60 + now.getMinutes() - 90 : (first ?? 8 * 60) - 30;
		requestAnimationFrame(() => {
			scroll.scrollTop = Math.max(0, (focus / 60) * hh);
		});

		if (!opts.onSelectTime) return;
		lane.classList.add('is-selectable');
		let ghost: HTMLElement | null = null;
		bindSelect<number>(lane, {
			ignore: (t) => !!t.closest('.cal-block'),
			pick: (_x, y) => {
				const r = lane.getBoundingClientRect();
				const min = Math.floor((((y - r.top) / hh) * 60) / SLOT) * SLOT;
				return Math.max(0, Math.min(DAY_MIN - SLOT, min));
			},
			preview: (a, b) => {
				ghost ??= h('div', 'cal-ghost', lane);
				const lo = Math.min(a, b);
				const hi = Math.max(a, b) + SLOT;
				ghost.style.top = `${(lo / 60) * hh}px`;
				ghost.style.height = `${((hi - lo) / 60) * hh}px`;
				ghost.textContent = `${fromMinutes(lo)}–${fromMinutes(hi)}`;
			},
			clear: () => {
				ghost?.remove();
				ghost = null;
			},
			commit: (a, b, dragged) => {
				const lo = Math.min(a, b);
				const hi = dragged ? Math.max(a, b) + SLOT : Math.min(DAY_MIN, lo + 60);
				opts.onSelectTime!(cursor, lo, hi);
			},
		});
	}

	function blockEl(b: DayBlock): HTMLElement {
		const { item } = b;
		const el = h('div', `cal-block cal-${item.kind}`);
		const height = ((b.end - b.start) / 60) * hh;
		el.style.top = `${(b.start / 60) * hh}px`;
		el.style.height = `${Math.max(height - 2, 20)}px`;
		el.style.left = `calc(${(b.col / b.cols) * 100}% + 2px)`;
		el.style.width = `calc(${100 / b.cols}% - 4px)`;
		el.style.setProperty('--c', colorOf(item));
		el.classList.toggle('is-done', !!item.done);
		el.classList.toggle('is-short', height < 44);
		el.title = describe(item);
		el.tabIndex = 0;
		el.setAttribute('role', 'button');
		const line = h('div', 'cal-block-line', el);
		if (item.kind === 'todo') check(line, item);
		h('span', 'cal-block-title', line, titleOf(item));
		h('span', 'cal-block-time', el.classList.contains('is-short') ? line : el, timeLabel(item));
		if (opts.onOpenItem) {
			el.addEventListener('click', () => opts.onOpenItem!(item, cursor));
			el.addEventListener('keydown', (e) => e.key === 'Enter' && opts.onOpenItem!(item, cursor));
		}
		return el;
	}

	function placeNow() {
		if (!nowEl) return;
		const d = new Date();
		nowEl.style.top = `${((d.getHours() * 60 + d.getMinutes()) / 60) * hh}px`;
	}

	const timer = window.setInterval(() => {
		if (today() !== shownToday) draw();
		else placeNow();
	}, 60_000);

	draw();

	return {
		get view() {
			return view;
		},
		get cursor() {
			return cursor;
		},
		show,
		refresh: () => {
			const top = body.querySelector('.cal-day-scroll')?.scrollTop;
			draw();
			if (top !== undefined) {
				requestAnimationFrame(() => {
					const s = body.querySelector('.cal-day-scroll');
					if (s) s.scrollTop = top;
				});
			}
		},
		destroy: () => {
			clearInterval(timer);
			root.replaceChildren();
		},
	};
}
