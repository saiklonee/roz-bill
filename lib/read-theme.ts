/**
 * Light or dark lives on the <html> element as data-theme, so the page looks right
 * before React starts. The script below puts it there. The first visit follows the
 * phone; after a choice, the browser remembers it.
 */
export const readTheme = `{let t;try{t=localStorage.getItem('theme')}catch{}document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}`;
