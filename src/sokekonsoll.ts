// Google Search Console på kontrollpanelet («Søk i Google»): visninger, klikk og snittposisjon per dag.
// Hentes enten med en tjenestekonto (service account) fra Google Cloud, som er lagt til som bruker (begrenset holder)
// på eiendommen i Search Console, eller med en Google-bruker som har tilgang (OAuth med refresh token). Ingen cookies
// og ingen innlogging for brukerne av admin.
//
// Oppsett i prosjektet (wrangler), én av de to hemmelighetene:
//   GSC_SERVICE_ACCOUNT  hele JSON-nøkkelen til tjenestekontoen (wrangler secret put GSC_SERVICE_ACCOUNT)
//   GSC_OAUTH            {"client_id","client_secret","refresh_token"} for en Google-bruker med tilgang til eiendommen
//                        (scripts/gsc-oauth.mjs i kit-en lager den). Brukes foran tjenestekontoen når begge er satt.
//   GSC_SITE             eiendommen, f.eks. "sc-domain:kunde.no" (domene) eller "https://kunde.no/" (nettadresse).
//                        Uten den brukes sc-domain:<NETTSTED>.
// Svarene hurtigbufres i 6 timer (Search Console oppdateres bare et par ganger i døgnet, og ligger 2–3 dager etter).
import { env } from "cloudflare:workers";

type Env = { GSC_SERVICE_ACCOUNT?: string; GSC_OAUTH?: string; GSC_SITE?: string; NETTSTED?: string };
type OAuth = { client_id: string; client_secret: string; refresh_token: string };
type Key = { client_email: string; private_key: string };

export type SearchStats = {
	site: string;
	daily: { day: string; clicks: number; impressions: number }[];
	clicks: number;
	impressions: number;
	// Snittposisjon for perioden (vektet etter visninger, som i Search Console), eller null uten visninger
	position: number | null;
	// Siste dag Search Console har tall for (data kommer 2–3 dager etter)
	lastDay: string | null;
};

const e = () => env as unknown as Env;

/** Eiendommen i Search Console, eller null når tjenestekontoen ikke er satt opp */
export function searchSite(): string | null {
	if (!e().GSC_SERVICE_ACCOUNT?.trim() && !e().GSC_OAUTH?.trim()) return null;
	const site = e().GSC_SITE?.trim();
	if (site) return site;
	const host = (e().NETTSTED ?? "").trim().toLowerCase().replace(/^www\./, "");
	return host ? `sc-domain:${host}` : null;
}

const b64url = (data: ArrayBuffer | string) =>
	btoa(typeof data === "string" ? data : String.fromCharCode(...new Uint8Array(data)))
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");

let token: { value: string; exp: number } | null = null;

// Tilgangsnøkkel fra Google, gjenbrukes til den nesten er utløpt
async function accessToken(): Promise<string> {
	if (token && token.exp > Date.now() + 60_000) return token.value;
	const oauth = e().GSC_OAUTH?.trim();
	const res = oauth ? await fromRefreshToken(JSON.parse(oauth) as OAuth) : await fromServiceAccount();
	if (!res.ok) throw new Error(`Google-innlogging feilet (${res.status}): ${await res.text()}`);
	const body = (await res.json()) as { access_token: string; expires_in: number };
	token = { value: body.access_token, exp: Date.now() + body.expires_in * 1000 };
	return token.value;
}

// Google-bruker: bytt refresh token mot en tilgangsnøkkel
const fromRefreshToken = (o: OAuth) =>
	fetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		headers: { "content-type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ grant_type: "refresh_token", client_id: o.client_id, client_secret: o.client_secret, refresh_token: o.refresh_token }),
	});

// Tjenestekonto: JWT signert med nøkkelen (RS256)
async function fromServiceAccount(): Promise<Response> {
	const key = JSON.parse(e().GSC_SERVICE_ACCOUNT!) as Key;
	const pem = key.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
	const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
	const signer = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
	const now = Math.floor(Date.now() / 1000);
	const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
	const claims = b64url(
		JSON.stringify({
			iss: key.client_email,
			scope: "https://www.googleapis.com/auth/webmasters.readonly",
			aud: "https://oauth2.googleapis.com/token",
			iat: now,
			exp: now + 3600,
		}),
	);
	const sig = b64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", signer, new TextEncoder().encode(`${head}.${claims}`)));
	return fetch("https://oauth2.googleapis.com/token", {
		method: "POST",
		headers: { "content-type": "application/x-www-form-urlencoded" },
		body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claims}.${sig}` }),
	});
}

type Row = { keys?: string[]; clicks: number; impressions: number; position: number };

async function query(site: string, body: Record<string, unknown>): Promise<Row[]> {
	const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
		method: "POST",
		headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	if (!res.ok) throw new Error(`Search Console svarte ${res.status}: ${await res.text()}`);
	return ((await res.json()) as { rows?: Row[] }).rows ?? [];
}

const CACHE_SECONDS = 6 * 3600;

/** Tall fra Search Console mellom to datoer (begge inkludert), eller null når den ikke er satt opp */
export async function searchStats(from: string, to: string): Promise<SearchStats | null> {
	const site = searchSite();
	if (!site) return null;

	// Hurtigbuffer per eiendom og periode (Cloudflare Cache API; finnes ikke i astro dev, da hentes det hver gang)
	const cache = (globalThis as { caches?: { default?: Cache } }).caches?.default;
	const cacheKey = new Request(`https://emdash-kit.internal/gsc2?site=${encodeURIComponent(site)}&from=${from}&to=${to}`);
	const hit = await cache?.match(cacheKey).catch(() => undefined);
	if (hit) return (await hit.json()) as SearchStats;

	// Bare ferdige tall (final): de ferske tallene for de siste dagene er ufullstendige og ser ut som et fall
	const range = { startDate: from, endDate: to, type: "web", dataState: "final" };
	const [byDay, total] = await Promise.all([query(site, { ...range, dimensions: ["date"], rowLimit: 1000 }), query(site, range)]);

	const perDay = new Map(byDay.map((r) => [r.keys![0]!, r]));
	const daily: SearchStats["daily"] = [];
	for (let d = new Date(`${from}T12:00:00Z`); d.toISOString().slice(0, 10) <= to; d = new Date(d.getTime() + 864e5)) {
		const day = d.toISOString().slice(0, 10);
		const r = perDay.get(day);
		daily.push({ day, clicks: r?.clicks ?? 0, impressions: r?.impressions ?? 0 });
	}
	const t = total[0];
	const stats: SearchStats = {
		site,
		daily,
		clicks: t?.clicks ?? 0,
		impressions: t?.impressions ?? 0,
		position: t && t.impressions ? Math.round(t.position * 10) / 10 : null,
		lastDay: byDay.length ? byDay.map((r) => r.keys![0]!).sort().at(-1)! : null,
	};
	await cache
		?.put(cacheKey, new Response(JSON.stringify(stats), { headers: { "content-type": "application/json", "cache-control": `max-age=${CACHE_SECONDS}` } }))
		.catch(() => undefined);
	return stats;
}
