// «Kommer snart»-siden: vises i stedet for nettstedet for besøkende som ikke er logget inn, når bryteren under
// Innstillinger → Generelt er på (src/innstillinger.ts, src/middleware.ts). Logoen, en overskrift og en undertekst,
// i prosjektets farger og skrift. Tekstene kan endres i admin; tomme felt gir standardtekstene under.
import { cssVars, kit, mode } from "./config";
import type { ComingSoon } from "./innstillinger";

export const COMING_SOON_DEFAULTS = {
	heading: "Kommer snart",
	subtitle: "Vi jobber med en ny nettside. Kom gjerne tilbake om litt.",
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function comingSoonPage(cs: ComingSoon): string {
	const heading = esc(cs.heading.trim() || COMING_SOON_DEFAULTS.heading);
	const subtitle = esc(cs.subtitle.trim() || COMING_SOON_DEFAULTS.subtitle);
	const name = esc(kit.brand.name);
	const lang = (kit.contentLocale || "nb").split("-")[0];
	const logo = kit.brand.logo ? `<img class="logo" src="${esc(kit.brand.logo)}" alt="${name}">` : `<div class="wordmark">${name}</div>`;
	const favicon = kit.brand.favicon || kit.brand.icon;
	return `<!DOCTYPE html>
<html lang="${esc(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="color-scheme" content="${mode}">
<title>${heading} – ${name}</title>
${favicon ? `<link rel="icon" href="${esc(favicon)}">` : ""}
${kit.brand.fontsCss ? `<link rel="stylesheet" href="${esc(kit.brand.fontsCss)}">` : ""}
<style>
:root{${cssVars()}}
*{box-sizing:border-box}
html,body{height:100%;margin:0}
body{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;background:var(--ek-paper);color:var(--ek-ink);font-family:var(--ek-font);-webkit-font-smoothing:antialiased}
main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;padding:48px 24px;text-align:center}
.logo{display:block;max-width:min(240px,70vw);max-height:72px;width:auto;height:auto}
.wordmark{font-family:var(--ek-heading);font-weight:var(--ek-heading-weight);font-size:22px;letter-spacing:.08em;text-transform:uppercase}
.rule{width:48px;height:3px;border-radius:2px;background:var(--ek-accent)}
h1{margin:0;max-width:16ch;font-family:var(--ek-heading);font-weight:var(--ek-heading-weight);font-size:clamp(40px,8vw,76px);line-height:1.05;letter-spacing:-.025em;text-wrap:balance}
p{margin:0;max-width:46ch;color:var(--ek-muted);font-size:clamp(17px,2.2vw,20px);line-height:1.55;text-wrap:pretty}
footer{padding:24px;text-align:center;color:var(--ek-muted);font-size:13px}
</style>
</head>
<body>
<main>
${logo}
<div class="rule" aria-hidden="true"></div>
<h1>${heading}</h1>
<p>${subtitle}</p>
</main>
<footer>© ${new Date().getFullYear()} ${name}</footer>
</body>
</html>`;
}
