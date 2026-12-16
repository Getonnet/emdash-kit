// Kit-innstillinger for administratorer: bryterne under Innstillinger → Sikkerhet, egne skript under Innstillinger → SEO
// og «Kommer snart» under Innstillinger → Generelt i EmDash.
import type { APIRoute } from "astro";
import {
	autoLogoutOn,
	autoUpdateOn,
	COMING_SOON_MAX,
	comingSoon,
	customScripts,
	SCRIPT_FIELDS,
	SCRIPT_MAX,
	setAutoLogout,
	setAutoUpdate,
	setComingSoon,
	setCustomScripts,
	type ComingSoon,
	type CustomScripts,
} from "../../innstillinger";

export const prerender = false;

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const all = async () => ({ autoLogout: await autoLogoutOn(), autoUpdate: await autoUpdateOn(), scripts: await customScripts(), comingSoon: await comingSoon() });

const isAdmin = (locals: App.Locals) => (locals.user?.role ?? 0) >= 50;

export const GET: APIRoute = async ({ locals }) => {
	if (!isAdmin(locals)) return json({ error: "forbidden" }, 403);
	return json(await all());
};

export const PUT: APIRoute = async ({ request, locals }) => {
	if (!isAdmin(locals)) return json({ error: "forbidden" }, 403);
	// Samme vern mot forfalskede forespørsler som EmDash sitt API
	if (request.headers.get("X-EmDash-Request") !== "1") return json({ error: "missing header" }, 400);
	const body = (await request.json().catch(() => null)) as { autoLogout?: unknown; autoUpdate?: unknown; scripts?: Record<string, unknown>; comingSoon?: Record<string, unknown> } | null;
	if (!body || (body.autoLogout === undefined && body.autoUpdate === undefined && body.scripts === undefined && body.comingSoon === undefined))
		return json({ error: "autoLogout, autoUpdate, scripts or comingSoon required" }, 400);
	if (body.autoLogout !== undefined && typeof body.autoLogout !== "boolean") return json({ error: "autoLogout must be true or false" }, 400);
	if (body.autoUpdate !== undefined && typeof body.autoUpdate !== "boolean") return json({ error: "autoUpdate must be true or false" }, 400);
	let scripts: CustomScripts | undefined;
	if (body.scripts !== undefined) {
		if (!body.scripts || typeof body.scripts !== "object") return json({ error: "scripts must be an object" }, 400);
		const s = body.scripts;
		for (const k of SCRIPT_FIELDS) {
			if (s[k] !== undefined && typeof s[k] !== "string") return json({ error: `scripts.${k} must be text` }, 400);
			if (typeof s[k] === "string" && (s[k] as string).length > SCRIPT_MAX) return json({ error: `scripts.${k} is longer than ${SCRIPT_MAX} characters` }, 400);
		}
		const current = await customScripts();
		scripts = Object.fromEntries(SCRIPT_FIELDS.map((k) => [k, typeof s[k] === "string" ? (s[k] as string).trim() : current[k]])) as CustomScripts;
	}
	let cs: ComingSoon | undefined;
	if (body.comingSoon !== undefined) {
		const c = body.comingSoon;
		if (!c || typeof c !== "object") return json({ error: "comingSoon must be an object" }, 400);
		if (c.on !== undefined && typeof c.on !== "boolean") return json({ error: "comingSoon.on must be true or false" }, 400);
		for (const k of ["heading", "subtitle"] as const) {
			if (c[k] !== undefined && typeof c[k] !== "string") return json({ error: `comingSoon.${k} must be text` }, 400);
			if (typeof c[k] === "string" && (c[k] as string).trim().length > COMING_SOON_MAX[k]) return json({ error: `comingSoon.${k} is longer than ${COMING_SOON_MAX[k]} characters` }, 400);
		}
		const current = await comingSoon();
		cs = {
			on: typeof c.on === "boolean" ? c.on : current.on,
			heading: typeof c.heading === "string" ? c.heading.trim() : current.heading,
			subtitle: typeof c.subtitle === "string" ? c.subtitle.trim() : current.subtitle,
		};
	}
	if (body.autoLogout !== undefined) await setAutoLogout(body.autoLogout as boolean);
	if (body.autoUpdate !== undefined) await setAutoUpdate(body.autoUpdate as boolean);
	if (scripts) await setCustomScripts(scripts);
	if (cs) await setComingSoon(cs);
	return json(await all());
};
