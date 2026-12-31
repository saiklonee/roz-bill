/**
 * Light or dark lives on the <html> element as data-theme, so the page looks right
 * before React starts. The script below puts it there. "System" follows the phone and
 * is what everyone starts with; only light and dark are remembered.
 */
export const readTheme = `{let t;try{t=localStorage.getItem('theme')}catch{}document.documentElement.dataset.theme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}`;
