// Calendar data and layout, shared by the blog (Calendar.astro) and the
// Obsidian plugin's calendar view. Plain TypeScript, no DOM, no time zones:
// every date is a wall-clock "YYYY-MM-DD" and every time a wall-clock "HH:mm".

export const CAL_COLORS = ['blue', 'green', 'orange', 'red', 'purple', 'teal', 'yellow', 'gray'] as const;
export type CalColor = (typeof CAL_COLORS)[number];
export type CalKind = 'event' | 'todo';

/** One entry of src/data/calendar.json: an event (일정) or a todo (할일). */
export interface CalItem {
	id: string;
	kind: CalKind;
	title: string;
	/** First day, YYYY-MM-DD. */
	date: string;
	/** Last day (inclusive) of an event that spans days. */
	endDate?: string;
	/** HH:mm. Without it the item lasts all day. */
	start?: string;
	end?: string;
	/** Todos only. */
	done?: boolean;
	/** The day a todo was checked off (YYYY-MM-DD). */
	doneOn?: string;
	/** Id of the project it belongs to. */
	project?: string;
	color?: CalColor;
	/** Kept in the vault, never published. */
	note?: string;
	/** Kept in the vault, never published. */
	private?: boolean;
}

export interface CalData {
	items: CalItem[];
}

export const DEFAULT_COLOR: Record<CalKind, CalColor> = { event: 'blue', todo: 'green' };
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$|^(24):(00)$/;

export const pad2 = (n: number) => String(n).padStart(2, '0');

/** A local Date as YYYY-MM-DD. */
export function ymd(d: Date): string {
	return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** YYYY-MM-DD as a Date at local noon (noon keeps DST shifts from changing the day). */
export function parseYmd(s: string): Date {
	const [y, m, d] = s.split('-').map(Number);
	return new Date(y, m - 1, d, 12);
}

export function addDays(day: string, n: number): string {
	const d = parseYmd(day);
	d.setDate(d.getDate() + n);
	return ymd(d);
}

export function addMonths(day: string, n: number): string {
	const d = parseYmd(day);
	const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
	const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
	target.setDate(Math.min(d.getDate(), last));
	return ymd(target);
}

export function daysBetween(a: string, b: string): number {
	return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86_400_000);
}

export const weekday = (day: string) => parseYmd(day).getDay();
export const monthKey = (day: string) => day.slice(0, 7);

/** The 6 weeks (Sunday first) that show the month of `day`. */
export function monthWeeks(day: string): string[][] {
	const first = `${day.slice(0, 7)}-01`;
	let cursor = addDays(first, -weekday(first));
	const weeks: string[][] = [];
	for (let w = 0; w < 6; w++) {
		const week: string[] = [];
		for (let i = 0; i < 7; i++) {
			week.push(cursor);
			cursor = addDays(cursor, 1);
		}
		weeks.push(week);
	}
	return weeks;
}

export function toMinutes(time: string | undefined): number | null {
	const m = TIME.exec(time ?? '');
	if (!m) return null;
	return m[3] ? 24 * 60 : Number(m[1]) * 60 + Number(m[2]);
}

/**
 * A typed time → "HH:mm": "9:20", "930", "15", "오후 3시", "3시 반", "오후3:30",
 * "3pm". "24:00" stays (the end of a day). Null when it is not a time.
 */
export function parseTime(input: string): string | null {
	let s = input.trim().toLowerCase().replace(/\s+/g, '');
	let half: 'am' | 'pm' | null = null;
	const lead = /^(오전|오후|am|pm)/.exec(s);
	if (lead) {
		half = lead[1] === '오후' || lead[1] === 'pm' ? 'pm' : 'am';
		s = s.slice(lead[1].length);
	} else {
		const tail = /(오전|오후|am|pm)$/.exec(s);
		if (tail) {
			half = tail[1] === '오후' || tail[1] === 'pm' ? 'pm' : 'am';
			s = s.slice(0, -tail[1].length);
		}
	}
	let h: number;
	let m = 0;
	let r: RegExpExecArray | null;
	if ((r = /^(\d{1,2})[:.](\d{2})$/.exec(s))) {
		h = Number(r[1]);
		m = Number(r[2]);
	} else if ((r = /^(\d{1,2})시(?:(\d{1,2})분?|(반))?$/.exec(s))) {
		h = Number(r[1]);
		m = r[3] ? 30 : r[2] ? Number(r[2]) : 0;
	} else if ((r = /^(\d{3,4})$/.exec(s))) {
		h = Math.floor(Number(r[1]) / 100);
		m = Number(r[1]) % 100;
	} else if ((r = /^(\d{1,2})$/.exec(s))) {
		h = Number(r[1]);
	} else return null;
	if (half && (h < 1 || h > 12)) return null;
	if (half === 'pm' && h < 12) h += 12;
	if (half === 'am' && h === 12) h = 0;
	if (m > 59 || h > 24 || (h === 24 && m > 0)) return null;
	return `${pad2(h)}:${pad2(m)}`;
}

/** "HH:mm"; 1440 is "24:00" (the end of a day). */
export function fromMinutes(min: number): string {
	const m = Math.max(0, Math.min(24 * 60, Math.round(min)));
	return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

/** "오전 9시", "오후 1:30" */
export function koreanTime(min: number): string {
	const h = Math.floor(min / 60) % 24;
	const m = min % 60;
	const half = h < 12 ? '오전' : '오후';
	const h12 = h % 12 === 0 ? 12 : h % 12;
	return m ? `${half} ${h12}:${pad2(m)}` : `${half} ${h12}시`;
}

/** "12월 4일 (금)" */
export function koreanDay(day: string, withYear = false): string {
	const d = parseYmd(day);
	const head = withYear ? `${d.getFullYear()}년 ` : '';
	return `${head}${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`;
}

export const koreanMonth = (day: string) => {
	const d = parseYmd(day);
	return `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
};

export const lastDay = (item: CalItem) =>
	item.kind === 'event' && item.endDate && item.endDate > item.date ? item.endDate : item.date;

export const occursOn = (item: CalItem, day: string) => item.date <= day && day <= lastDay(item);
export const isMultiDay = (item: CalItem) => lastDay(item) !== item.date;

/** Start/end in minutes for an item that has a time on a single day. */
export function timeRange(item: CalItem): { start: number; end: number } | null {
	if (isMultiDay(item)) return null;
	const start = toMinutes(item.start);
	if (start === null) return null;
	let end = toMinutes(item.end);
	if (end === null || end <= start) end = Math.min(24 * 60, start + 60);
	return { start, end };
}

export function timeLabel(item: CalItem): string {
	const r = timeRange(item);
	return r ? `${fromMinutes(r.start)}–${fromMinutes(r.end)}` : '';
}

/** Makes whatever the JSON holds safe to draw. Drops entries without a valid date. */
export function normalizeItems(raw: unknown): CalItem[] {
	const list = Array.isArray(raw) ? raw : Array.isArray((raw as CalData | null)?.items) ? (raw as CalData).items : [];
	const out: CalItem[] = [];
	for (const r of list as Partial<CalItem>[]) {
		if (!r || typeof r !== 'object' || !DATE.test(String(r.date ?? ''))) continue;
		const kind: CalKind = r.kind === 'todo' ? 'todo' : 'event';
		const item: CalItem = {
			id: String(r.id ?? `${r.date}-${out.length}`),
			kind,
			title: String(r.title ?? '').trim() || (kind === 'todo' ? '할일' : '일정'),
			date: String(r.date),
		};
		if (kind === 'event' && DATE.test(String(r.endDate ?? '')) && String(r.endDate) > item.date) item.endDate = String(r.endDate);
		const start = toMinutes(r.start);
		if (start !== null && start < 24 * 60) {
			item.start = fromMinutes(start);
			const end = toMinutes(r.end);
			if (end !== null && end > start) item.end = fromMinutes(end);
		}
		if (kind === 'todo' && r.done) {
			item.done = true;
			if (DATE.test(String(r.doneOn ?? ''))) item.doneOn = String(r.doneOn);
		}
		if (typeof r.project === 'string' && r.project) item.project = r.project;
		if (r.color && (CAL_COLORS as readonly string[]).includes(r.color)) item.color = r.color;
		if (typeof r.note === 'string' && r.note.trim()) item.note = r.note;
		if (r.private) item.private = true;
		out.push(item);
	}
	return out;
}

/** What the blog shows: every 일정 and 할일 (they are all public), without their notes. */
export function publicItems(items: CalItem[]): CalItem[] {
	return items
		.map(({ note: _note, private: _private, ...rest }) => rest)
		.sort(compareItems);
}

/** Multi-day first, then all-day, then by time; events before todos. */
export function compareItems(a: CalItem, b: CalItem): number {
	return (
		a.date.localeCompare(b.date) ||
		daysBetween(b.date, lastDay(b)) - daysBetween(a.date, lastDay(a)) ||
		(timeRange(a)?.start ?? -1) - (timeRange(b)?.start ?? -1) ||
		(a.kind === b.kind ? 0 : a.kind === 'event' ? -1 : 1) ||
		a.title.localeCompare(b.title, 'ko')
	);
}

export interface WeekSlot {
	item: CalItem;
	/** 0–6 */
	col: number;
	span: number;
	lane: number;
	/** The item continues from the previous week / into the next. */
	before: boolean;
	after: boolean;
}

/** Places a week's items in lanes (rows) so bars never overlap. */
export function layoutWeek(items: CalItem[], week: string[]): { slots: WeekSlot[]; lanes: number } {
	const first = week[0];
	const last = week[week.length - 1];
	const inWeek = items.filter((i) => i.date <= last && lastDay(i) >= first);
	inWeek.sort((a, b) => {
		const ca = a.date < first ? 0 : daysBetween(first, a.date);
		const cb = b.date < first ? 0 : daysBetween(first, b.date);
		return ca - cb || compareItems(a, b);
	});
	const taken: boolean[][] = [];
	const slots: WeekSlot[] = [];
	for (const item of inWeek) {
		const col = item.date < first ? 0 : daysBetween(first, item.date);
		const endCol = lastDay(item) > last ? 6 : daysBetween(first, lastDay(item));
		const span = endCol - col + 1;
		let lane = 0;
		while (taken[lane]?.slice(col, endCol + 1).some(Boolean)) lane++;
		taken[lane] ??= Array(7).fill(false);
		for (let c = col; c <= endCol; c++) taken[lane][c] = true;
		slots.push({ item, col, span, lane, before: item.date < first, after: lastDay(item) > last });
	}
	return { slots, lanes: taken.length };
}

/** How many items each day of the week hides when only `maxLanes` lanes are drawn. */
export function hiddenPerDay(slots: WeekSlot[], maxLanes: number): number[] {
	const hidden = Array(7).fill(0);
	for (const s of slots) {
		if (s.lane < maxLanes) continue;
		for (let c = s.col; c < s.col + s.span; c++) hidden[c]++;
	}
	return hidden;
}

export interface DayBlock {
	item: CalItem;
	start: number;
	end: number;
	col: number;
	cols: number;
}

/** A day's items: the all-day row, and timed blocks placed side by side when they overlap. */
export function layoutDay(items: CalItem[], day: string): { allDay: CalItem[]; blocks: DayBlock[] } {
	const today = items.filter((i) => occursOn(i, day)).sort(compareItems);
	const allDay = today.filter((i) => !timeRange(i));
	const timed = today
		.flatMap((item) => {
			const r = timeRange(item);
			return r ? [{ item, ...r }] : [];
		})
		.sort((a, b) => a.start - b.start || b.end - a.end);

	const blocks: DayBlock[] = [];
	let cluster: DayBlock[] = [];
	let clusterEnd = -1;
	const flush = () => {
		const cols = cluster.reduce((n, b) => Math.max(n, b.col + 1), 0);
		for (const b of cluster) b.cols = cols;
		blocks.push(...cluster);
		cluster = [];
	};
	for (const t of timed) {
		if (cluster.length && t.start >= clusterEnd) flush();
		const used = new Set(cluster.filter((b) => b.end > t.start).map((b) => b.col));
		let col = 0;
		while (used.has(col)) col++;
		cluster.push({ ...t, col, cols: 1 });
		clusterEnd = Math.max(clusterEnd, t.end);
	}
	flush();
	return { allDay, blocks };
}

export function newId(): string {
	return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
