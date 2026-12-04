// Pill switches (월간 · 일간, 최신순 · 오래된순, 일정 · 할일, …): the light
// "thumb" behind the chosen button slides to the new one instead of jumping.
// It follows whichever button is pressed (aria-pressed="true") or active
// (.is-active), so the code that switches the buttons stays as it is.
// Shared by the blog and the Obsidian plugin; the look is in widgets.css.

/** How long the thumb takes to slide (ms): redraw after it, not during. */
export const PILL_MS = 260;

export function slidingPill(seg: HTMLElement): void {
	if (seg.dataset.pill !== undefined) return;
	seg.dataset.pill = '';
	const thumb = seg.ownerDocument.createElement('span');
	thumb.className = 'pill-thumb';
	thumb.setAttribute('aria-hidden', 'true');
	seg.prepend(thumb);

	const place = () => {
		const on = Array.from(seg.children).find(
			(el): el is HTMLElement => el !== thumb && (el.getAttribute('aria-pressed') === 'true' || el.classList.contains('is-active')),
		);
		if (!on || !on.offsetWidth) {
			thumb.style.opacity = '0';
			return;
		}
		thumb.style.opacity = '1';
		thumb.style.width = `${on.offsetWidth}px`;
		thumb.style.height = `${on.offsetHeight}px`;
		thumb.style.transform = `translate(${on.offsetLeft}px, ${on.offsetTop}px)`;
	};

	place();
	// Placed first without motion; it slides from then on.
	const win = seg.ownerDocument.defaultView ?? window;
	win.requestAnimationFrame(() => {
		place();
		win.requestAnimationFrame(() => seg.classList.add('pill-ready'));
	});
	new MutationObserver(place).observe(seg, { subtree: true, attributes: true, attributeFilter: ['aria-pressed', 'class'] });
	if (typeof ResizeObserver !== 'undefined') new ResizeObserver(place).observe(seg);
}
