// E-postlogg: hver e-post nettstedet sender (skjemaer, invitasjoner, innloggingslenker o.l.) med tid, type, mottaker,
// emne og om den ble sendt eller feilet, lagret i D1 (tabellen <prefix>_email_log). Selve teksten og vedlegg lagres ikke.
// Radene slettes etter 90 dager. Vises for super admin på /admin/epostlogg.
//
// EmDash sine egne e-poster logges av e-postpluginen (src/email-plugin.ts). Prosjektets egne e-poster (f.eks. skjemaer)
// sendes med sendEmail, som sender med bindingen EMAIL og logger:
//   import { sendEmail } from "@getonnet/emdash-kit/epost";
//   await sendEmail("skjema", { from, to, subject, text, html });
import { env } from "cloudflare:workers";
import { names } from "./config";

type D1 = {
	prepare(sql: string): { bind(...v: unknown[]): any; all<T = any>(): Promise<{ results: T[] }>; run(): Promise<unknown> };
	exec(sql: string): Promise<unknown>;
};
const db = () => (env as unknown as { DB?: D1 }).DB;

/** Hvor lenge radene beholdes */
export const KEEP_DAYS = 90;

let ready = false;
async function ensureTable(d: D1) {
	if (ready) return;
	await d.exec(
		`CREATE TABLE IF NOT EXISTS ${names.emailLogTable} (id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL, kind TEXT NOT NULL, to_addr TEXT NOT NULL, subject TEXT NOT NULL, status TEXT NOT NULL, error TEXT, message_id TEXT)`,
	);
	await d.exec(`CREATE INDEX IF NOT EXISTS ${names.emailLogTable}_at ON ${names.emailLogTable} (at)`);
	ready = true;
}

// Gamle rader slettes høyst én gang i døgnet per Worker-instans (ingen egen cron trengs)
let prunedAt = 0;
async function prune(d: D1) {
	if (Date.now() - prunedAt < 864e5) return;
	prunedAt = Date.now();
	const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
	await d.prepare(`DELETE FROM ${names.emailLogTable} WHERE at < ?`).bind(cutoff).run();
}

type Address = string | { email: string; name?: string };
/** Mottaker(e) som tekst: "a@b.no, c@d.no" */
export function addresses(to: Address | Address[] | undefined | null): string {
	const list = Array.isArray(to) ? to : to ? [to] : [];
	return list.map((a) => (typeof a === "string" ? a : a.email)).join(", ");
}

export type EmailLogEntry = {
	/** Hva slags e-post: "skjema", "system" (EmDash: invitasjon, innloggingslenke …) eller en plugin-id */
	kind: string;
	to: string;
	subject: string;
	status: "sent" | "failed";
	error?: string | null;
	messageId?: string | null;
};

/** Skriver én rad. Feiler aldri: en feil i loggen skal ikke stoppe e-posten. */
export async function logEmail(entry: EmailLogEntry): Promise<void> {
	const d = db();
	if (!d) return;
	try {
		await ensureTable(d);
		await d
			.prepare(`INSERT INTO ${names.emailLogTable} (at, kind, to_addr, subject, status, error, message_id) VALUES (?, ?, ?, ?, ?, ?, ?)`)
			.bind(
				new Date().toISOString(),
				entry.kind.slice(0, 60),
				entry.to.slice(0, 500),
				entry.subject.slice(0, 300),
				entry.status,
				entry.error ? entry.error.slice(0, 500) : null,
				entry.messageId ? String(entry.messageId).slice(0, 200) : null,
			)
			.run();
		await prune(d);
	} catch (error) {
		console.error("[emdash-kit] e-postloggen:", (error as Error)?.message);
	}
}

/** Feilmeldingen fra Cloudflare (med kode når den finnes) */
export const errorText = (error: unknown) => {
	const code = (error as { code?: string })?.code;
	const message = (error as Error)?.message ?? String(error);
	return code && !message.includes(code) ? `${code}: ${message}` : message;
};

type SendMessage = { to: Address | Address[]; subject: string; [key: string]: unknown };

/**
 * Sender en e-post med bindingen EMAIL (Cloudflare Email Sending) og logger den.
 * Kaster videre hvis sendingen feiler, så kalleren kan svare brukeren som før.
 */
export async function sendEmail(kind: string, message: SendMessage): Promise<unknown> {
	const binding = (env as unknown as { EMAIL?: { send(m: unknown): Promise<unknown> } }).EMAIL;
	const base = { kind, to: addresses(message.to), subject: message.subject };
	try {
		if (!binding) throw new Error("Bindingen EMAIL mangler i wrangler.jsonc");
		const result = await binding.send(message);
		await logEmail({ ...base, status: "sent", messageId: (result as { messageId?: string } | undefined)?.messageId ?? null });
		return result;
	} catch (error) {
		await logEmail({ ...base, status: "failed", error: errorText(error) });
		throw error;
	}
}

export type EmailLogRow = { id: number; at: string; kind: string; to_addr: string; subject: string; status: string; error: string | null; message_id: string | null };

/** De siste radene (nyeste først), eventuelt bare de som feilet */
export async function emailLog(opts: { failedOnly?: boolean; limit?: number } = {}): Promise<{ rows: EmailLogRow[]; failed: number; total: number }> {
	const d = db();
	if (!d) return { rows: [], failed: 0, total: 0 };
	await ensureTable(d);
	const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500);
	const where = opts.failedOnly ? `WHERE status = 'failed'` : "";
	const rows = (await d.prepare(`SELECT * FROM ${names.emailLogTable} ${where} ORDER BY id DESC LIMIT ?`).bind(limit).all<EmailLogRow>()).results;
	const counts = (
		await d.prepare(`SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed FROM ${names.emailLogTable}`).all<{ total: number; failed: number | null }>()
	).results[0];
	return { rows, failed: counts?.failed ?? 0, total: counts?.total ?? 0 };
}
