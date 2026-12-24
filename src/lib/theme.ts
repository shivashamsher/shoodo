export type Theme = "system" | "light" | "dark";
/** Dark brown is SHOODO's own look. Light and "match device" are choices in Settings. */
export const DEFAULT_THEME: Theme = "dark";
export const themeScript = `(function(){try{var m=matchMedia("(prefers-color-scheme: dark)");var a=function(){var t=localStorage.getItem("shoodo-theme")||"${DEFAULT_THEME}";document.documentElement.dataset.theme=t==="system"?(m.matches?"dark":"light"):t};a();m.addEventListener("change",a);window.addEventListener("shoodo-theme",a)}catch(e){}})()`;
export function readTheme(): Theme { return (localStorage.getItem("shoodo-theme") as Theme | null) ?? DEFAULT_THEME; }
export function writeTheme(t: Theme) { localStorage.setItem("shoodo-theme", t); window.dispatchEvent(new Event("shoodo-theme")); }
export function subscribeTheme(cb: () => void) { window.addEventListener("shoodo-theme", cb); return () => window.removeEventListener("shoodo-theme", cb); }
