// Ventende invitasjoner under Brukere i EmDash (src/middleware.ts). EmDash viser bare brukere som har godtatt, så de
// som er invitert men ikke har laget konto ennå, hentes her fra EmDash sin tabell auth_tokens (type "invite").
// GET: invitasjonene (siste per e-post, også utløpte). DELETE { email }: trekk tilbake.
// DELETE { email, keepLatest: true }: etter «Send på nytt» (ny invitasjon via EmDash), fjern de eldre lenkene.
// Bare administratorer (EmDash-nivå 50, som kreves for å invitere).
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";

export const prerender = false;

type Stmt = { bind(...v: unknown[]): Stmt; all<T = any>(): Promise<{ results: T[] }>; run(): Promise<unknown> };
const db = () => (env as unknown as { DB: { prepare(sql: string): Stmt } }).DB;

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const isAdmin = (locals: App.Locals) => ((locals.user as { role?: number } | undefined)?.role ?? 0) >= 50;

export const GET: APIRoute = async ({ locals }) => {
	if (!locals.user) return json({ error: "unauthorized" }, 401);
	if (!isAdmin(locals)) return json({ error: "forbidden" }, 403);
	// Den nyeste invitasjonen per e-post (SQLite tar de andre kolonnene fra raden med max), uten dem som har konto
	const rows = await db()
		.prepare(
			`SELECT lower(t.email) AS email, t.role AS role, max(t.created_at) AS sentAt, t.expires_at AS expiresAt, u.name AS invitedBy
			 FROM auth_tokens t LEFT JOIN users u ON u.id = t.invited_by
			 WHERE t.type = 'invite' AND t.email IS NOT NULL AND lower(t.email) NOT IN (SELECT lower(email) FROM users)
			 GROUP BY lower(t.email) ORDER BY sentAt DESC LIMIT 100`,
		)
		.all<{ email: string; role: number | null; sentAt: string; expiresAt: string; invitedBy: string | null }>();
	return json({ invites: rows.results });
};

export const DELETE: APIRoute = async ({ request, locals }) => {
	if (!locals.user) return json({ error: "unauthorized" }, 401);
	if (!isAdmin(locals)) return json({ error: "forbidden" }, 403);
	if (request.headers.get("X-EmDash-Request") !== "1") return json({ error: "missing_header" }, 400);
	const body = (await request.json().catch(() => null)) as { email?: unknown; keepLatest?: unknown } | null;
	const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
	if (!email || !email.includes("@")) return json({ error: "invalid_email" }, 400);
	const sql = body?.keepLatest
		? `DELETE FROM auth_tokens WHERE type = 'invite' AND lower(email) = ?1
		   AND created_at < (SELECT max(created_at) FROM auth_tokens WHERE type = 'invite' AND lower(email) = ?1)`
		: `DELETE FROM auth_tokens WHERE type = 'invite' AND lower(email) = ?1`;
	await db().prepare(sql).bind(email).run();
	return json({ ok: true });
};
