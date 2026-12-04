// Draws every [data-heatmap] on the page, ending at the visitor's today.
import { koreanDay, ymd } from './calendar-core';
import { heatmapWeeks, renderHeatmap } from './heatmap';
import { achievementLevel, countLevel } from './project-core';

/** day → [posts, timeline entries + follow-ups] */
export type WritingDays = Record<string, [number, number]>;
/** day → [달성도, 진척도, memo] */
export type CheckDays = Record<string, [number, number, string?]>;

export type HeatmapData =
	| { mode: 'writing'; days: WritingDays; links: Record<string, string>; weeks?: number }
	| { mode: 'check'; days: CheckDays; weeks?: number; compact?: boolean; anchors?: boolean };

export function bootHeatmaps(scope: ParentNode = document): void {
	const today = ymd(new Date());
	for (const el of scope.querySelectorAll<HTMLElement>('[data-heatmap]')) {
		const data = JSON.parse(el.dataset.heatmap ?? '{}') as HeatmapData;
		const weeks = data.weeks ?? 53;
		const from = heatmapWeeks(today, weeks)[0].find(Boolean) ?? today;
		const span = weeks >= 52 ? '지난 1년 동안' : `최근 ${weeks}주 동안`;
		if (data.mode === 'writing') {
			let posts = 0;
			let notes = 0;
			const values: Record<string, number> = {};
			for (const [d, [p, n]] of Object.entries(data.days)) {
				values[d] = p + n;
				if (d >= from && d <= today) {
					posts += p;
					notes += n;
				}
			}
			renderHeatmap(el, {
				values,
				today,
				weeks,
				level: countLevel,
				tip: (d) => {
					const [p, n] = data.days[d] ?? [0, 0];
					const parts = [p && `글 ${p}편`, n && `기록 ${n}개`].filter(Boolean);
					return `${koreanDay(d)} · ${parts.join(' · ') || '작성 없음'}`;
				},
				href: (d) => data.links[d],
				summary: `${span} 글 ${posts}편 · 기록 ${notes}개`,
			});
		} else {
			const values: Record<string, number> = {};
			let checked = 0;
			for (const [d, [a]] of Object.entries(data.days)) {
				values[d] = a;
				if (d >= from && d <= today) checked++;
			}
			renderHeatmap(el, {
				values,
				today,
				weeks,
				compact: data.compact,
				level: (v) => (v === undefined ? 0 : Math.max(achievementLevel(v), v === 0 ? 0 : 1)),
				tip: (d) => {
					const c = data.days[d];
					if (!c) return `${koreanDay(d)} · 체크 없음`;
					return `${koreanDay(d)} · 달성도 ${c[0]}% · 진척도 ${c[1]}%${c[2] ? ` · ${c[2]}` : ''}`;
				},
				href: data.anchors ? (d) => (data.days[d] ? `#check-${d}` : undefined) : undefined,
				summary: `${span} ${checked}일 체크`,
				legend: ['0%', '100%'],
			});
		}
	}
}
