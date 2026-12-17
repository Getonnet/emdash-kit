// Lager hemmeligheten GSC_OAUTH (Søk i Google på kontrollpanelet) for en Google-bruker med tilgang til eiendommen
// i Search Console. Bruk:
//   node scripts/gsc-oauth.mjs <OAuth-klient.json> <utfil.json>
// OAuth-klient.json: lastet ned fra Google Cloud → APIs & Services → Credentials (type «Desktop app»).
// Skriptet viser en adresse: åpne den, logg inn med brukeren og godta lesetilgang til Search Console.
// Resultatet ({client_id, client_secret, refresh_token}) skrives til utfil.json (ikke til skjermen), og legges inn med
//   wrangler secret put GSC_OAUTH < utfil.json
// Slett utfil.json etterpå.
import { createServer } from "node:http";
import { readFileSync, writeFileSync } from "node:fs";

const [clientFile, outFile] = process.argv.slice(2);
if (!clientFile || !outFile) {
	console.error("Bruk: node scripts/gsc-oauth.mjs <OAuth-klient.json> <utfil.json>");
	process.exit(1);
}
const raw = JSON.parse(readFileSync(clientFile, "utf8"));
const { client_id, client_secret } = raw.installed ?? raw.web ?? raw;
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

const server = createServer(async (req, res) => {
	const url = new URL(req.url, "http://127.0.0.1");
	const code = url.searchParams.get("code");
	if (!code) {
		res.writeHead(400).end(url.searchParams.get("error") ?? "Mangler kode");
		return;
	}
	const redirect_uri = `http://127.0.0.1:${server.address().port}`;
	const t = await (
		await fetch("https://oauth2.googleapis.com/token", {
			method: "POST",
			body: new URLSearchParams({ grant_type: "authorization_code", code, client_id, client_secret, redirect_uri }),
		})
	).json();
	if (!t.refresh_token) {
		res.writeHead(500, { "content-type": "text/plain; charset=utf-8" }).end("Fikk ikke refresh token. Se terminalen.");
		console.error("Feil fra Google:", t.error, t.error_description ?? "");
		process.exit(1);
	}
	writeFileSync(outFile, JSON.stringify({ client_id, client_secret, refresh_token: t.refresh_token }));
	res.writeHead(200, { "content-type": "text/plain; charset=utf-8" }).end("Ferdig. Du kan lukke denne fanen.");
	console.log(`Lagret i ${outFile}`);
	server.close();
});

server.listen(0, "127.0.0.1", () => {
	const redirect_uri = `http://127.0.0.1:${server.address().port}`;
	const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
	auth.search = new URLSearchParams({ client_id, redirect_uri, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent" });
	console.log(`Åpne og logg inn:\n${auth}`);
});
