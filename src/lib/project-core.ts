// Projects: daily self-checks (달성도 = how well today went, 진척도 = how far
// the whole project is), shared by the blog and the Obsidian plugin.
import { addDays, type CalItem } from './calendar-core';

export interface DailyCheck {
	/** 달성도: how much of today's plan got done, 0–100. */
	a: number;
	/** 진척도: how far the whole project is, 0–100. */
	p: number;
	memo?: string;
}
/** date (YYYY-MM-DD) → check */
export type ProjectChecks = Record<string, DailyCheck>;
/** project id → checks */
export type ChecksByProject = Record<string, ProjectChecks>;

export const PROJECT_STATUS = { active: '진행 중', paused: '잠시 멈춤', done: '완료' } as const;
export type ProjectStatus = keyof typeof PROJECT_STATUS;

export const statusOf = (v: unknown): ProjectStatus =>
	v === 'done' || v === 'paused' ? v : v === '완료' ? 'done' : v === '잠시 멈춤' || v === '보류' ? 'paused' : 'active';

/** The planner file: calendar items plus project checks. */
export interface PlannerData {
	items: CalItem[];
	checks: ChecksByProject;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const pct = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

export function normalizeChecks(raw: unknown): ChecksByProject {
	const out: ChecksByProject = {};
	if (!raw || typeof raw !== 'object') return out;
	for (const [id, days] of Object.entries(raw as Record<string, unknown>)) {
		if (!days || typeof days !== 'object') continue;
		const clean: ProjectChecks = {};
		for (const [day, c] of Object.entries(days as Record<string, Partial<DailyCheck>>)) {
			if (!DATE.test(day) || !c || typeof c !== 'object') continue;
			clean[day] = { a: pct(c.a), p: pct(c.p) };
			if (typeof c.memo === 'string' && c.memo.trim()) clean[day].memo = c.memo.trim();
		}
		if (Object.keys(clean).length) out[id] = clean;
	}
	return out;
}

/** Checks, newest first. */
export function checkList(checks: ProjectChecks | undefined): [string, DailyCheck][] {
	return Object.entries(checks ?? {}).sort((x, y) => y[0].localeCompare(x[0]));
}

export const latestCheck = (checks: ProjectChecks | undefined) => checkList(checks)[0] ?? null;
export const currentProgress = (checks: ProjectChecks | undefined) => latestCheck(checks)?.[1].p ?? 0;

/** Days in a row, up to today (or yesterday, if today has no check yet), with some 달성도. */
export function streak(checks: ProjectChecks | undefined, today: string): number {
	if (!checks) return 0;
	let day = checks[today]?.a ? today : addDays(today, -1);
	let n = 0;
	while (checks[day]?.a) {
		n++;
		day = addDays(day, -1);
	}
	return n;
}

/** Average 달성도 over the checks of the last `days` days. */
export function averageAchievement(checks: ProjectChecks | undefined, today: string, days = 30): number | null {
	const from = addDays(today, -(days - 1));
	const list = checkList(checks).filter(([d]) => d >= from && d <= today);
	return list.length ? Math.round(list.reduce((n, [, c]) => n + c.a, 0) / list.length) : null;
}

/** 0–4 heat level for a 달성도 (undefined = no check that day). */
export function achievementLevel(a: number | undefined): number {
	if (a === undefined || a <= 0) return 0;
	if (a <= 25) return 1;
	if (a <= 50) return 2;
	if (a <= 75) return 3;
	return 4;
}

/** 0–4 heat level for a count of things written on a day. */
export function countLevel(n: number | undefined): number {
	if (!n) return 0;
	if (n === 1) return 1;
	if (n === 2) return 2;
	if (n <= 4) return 3;
	return 4;
}

/** A project's todos split into open and done, and its events. */
export function projectItems(items: CalItem[], id: string) {
	const mine = items.filter((i) => i.project === id);
	const todo = mine.filter((i) => i.kind === 'todo' && !i.done).sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? ''));
	const done = mine
		.filter((i) => i.kind === 'todo' && i.done)
		.sort((a, b) => (b.doneOn ?? b.date).localeCompare(a.doneOn ?? a.date));
	const events = mine.filter((i) => i.kind === 'event').sort((a, b) => a.date.localeCompare(b.date) || (a.start ?? '').localeCompare(b.start ?? ''));
	return { todo, done, events };
}
