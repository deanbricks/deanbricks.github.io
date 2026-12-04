// src/data/planner.json is written by the plugin: calendar items (일정·할일)
// and the daily project checks. Without the file the calendar is hidden.
import { type CalItem, normalizeItems } from './calendar-core';
import { type ChecksByProject, normalizeChecks } from './project-core';

const files = import.meta.glob<unknown>('../data/planner.json', { eager: true, import: 'default' });
const raw = Object.values(files)[0] as { items?: unknown; checks?: unknown; calendar?: boolean } | undefined;

/** The plugin can keep the calendar off the blog and still publish project checks. */
export const plannerEnabled = raw !== undefined && raw.calendar !== false;
export const calendarItems: CalItem[] = normalizeItems(raw?.items);
export const projectChecks: ChecksByProject = normalizeChecks(raw?.checks);
