/* global matchMedia, URLSearchParams, AbortController */
// Sezar Motion. Browser ES module, no framework or global animation loop.
export const time = Object.freeze({ press: 140, reveal: 540, enter: 840, leave: 650 });
export const ease = 'cubic-bezier(.2,.75,.2,1)';
export const reduced = () =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
// The only accepted hint is cosmetic. Never serialize a user, token or URL.
export function continuity(search) {
  return new URLSearchParams(search).get('continuity') === '1';
}
export function transition(element, kind = 'enter', duration = time.reveal) {
  const frames = {
    enter: [
      { opacity: 0, translate: '0 18px' },
      { opacity: 1, translate: '0 0' },
    ],
    leave: [{ opacity: 1 }, { opacity: 0, translate: '0 -12px' }],
    dialog: [
      { opacity: 0, scale: 0.94 },
      { opacity: 1, scale: 1 },
    ],
    error: [{ translate: '0' }, { translate: '-4px' }, { translate: '4px' }, { translate: '0' }],
    success: [{ scale: 0.98 }, { scale: 1.03 }, { scale: 1 }],
  };
  if (!element?.animate || reduced()) return () => {};
  const animation = element.animate(frames[kind] ?? frames.enter, { duration, easing: ease });
  return () => animation.cancel();
}
export function disclosure(button, panel) {
  const controller = new AbortController();
  const { signal } = controller;
  const update = (open) => {
    button.setAttribute('aria-expanded', String(open));
    panel.hidden = !open;
    if (open) transition(panel, 'dialog');
    else button.focus();
  };
  button.addEventListener('click', () => update(panel.hidden), { signal });
  panel.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') update(false);
    },
    { signal },
  );
  return () => controller.abort();
}
// Provide actual task counts, including cached resources. Skip only hides the artwork.
export function loader(container) {
  const bar = container.querySelector('progress');
  const dismiss = () => {
    container.hidden = true;
  };
  container.querySelector('[data-skip]')?.addEventListener('click', dismiss, { once: true });
  return {
    update(count, total) {
      if (bar && total > 0) {
        bar.max = total;
        bar.value = Math.min(total, Math.max(0, count));
      }
      if (total > 0 && count >= total) dismiss();
    },
    fail(message) {
      container.hidden = false;
      const status = container.querySelector('[role=status]');
      if (status) status.textContent = message;
      transition(container, 'error', time.press);
    },
    destroy() {
      container.querySelector('[data-skip]')?.removeEventListener('click', dismiss);
      dismiss();
    },
  };
}
