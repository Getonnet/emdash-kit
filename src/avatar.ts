// Profilbilde for GetOnNet-ansatte: alle med e-post på GetOnNet-domenene får GetOnNet-logoen (rød «G») som
// profilbilde, på alle nettstedene med kit-en (ønsket av Tor). EmDash viser `users.avatar_url` overalt der
// brukeren vises (Brukere, kommentarer, hvem som er inne); kit-ens egne kort bruker avatarFor().
import { env } from "cloudflare:workers";

type D1 = { prepare(sql: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } };

export const GETONNET_DOMAINS = ["getonnet.no", "getonnet.agency"];

/** GetOnNet-logoen som data-URL (EmDash tillater data: i img-src), så den virker uten egne filer på nettstedet */
export const GETONNET_AVATAR =
	"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'%3E%3Crect width='400' height='400' fill='%23EB5757'/%3E%3Cpath d='M209.427 340.928C131.166 340.928 67.084 283.65 67.084 200.286C67.084 116.356 132.868 59.0781 209.427 59.0781C245.722 59.0781 278.045 70.4201 301.864 91.4028L267.271 129.966C252.527 119.758 233.245 112.386 213.396 112.386C163.491 112.386 127.197 148.68 127.197 199.719C127.197 250.759 162.357 287.053 209.994 287.053C246.289 287.053 271.24 274.01 279.181 239.417H213.963V190.646H331.353C343.829 283.65 283.717 340.928 209.427 340.928Z' fill='%23fff'/%3E%3C/svg%3E";

const domain = (email: string) => email.trim().toLowerCase().split("@").pop() ?? "";

/** Profilbildet kit-en vil vise for e-posten, eller null (da brukes EmDash sitt eget / initialene) */
export function avatarFor(email: string | null | undefined): string | null {
	return email && GETONNET_DOMAINS.includes(domain(email)) ? GETONNET_AVATAR : null;
}

/**
 * Setter GetOnNet-logoen som profilbilde for alle brukere med GetOnNet-e-post som ikke har den ennå. Kjøres når
 * admin åpnes; spørringen endrer ingen rader når alt er riktig, så den er billig. Feil stopper aldri siden.
 */
export async function syncAvatars(): Promise<void> {
	const db = (env as unknown as { DB?: D1 }).DB;
	if (!db) return;
	const like = GETONNET_DOMAINS.map(() => "lower(email) LIKE ?").join(" OR ");
	await db
		.prepare(`UPDATE users SET avatar_url = ? WHERE (${like}) AND (avatar_url IS NULL OR avatar_url <> ?)`)
		.bind(GETONNET_AVATAR, ...GETONNET_DOMAINS.map((d) => `%@${d}`), GETONNET_AVATAR)
		.run();
}
