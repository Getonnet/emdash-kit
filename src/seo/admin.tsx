// SEO-sjekk i sidefeltet når man redigerer innhold i EmDash-admin (samlingene i defineKit({ seo: { collections } })).
// Leser det som står i skjemaet akkurat nå (editorDraft.get(), hvert halve sekund, også før lagring) og viser
// to veiledende scorer (SEO og AI-synlighet), Google-forhåndsvisning, lengde på SEO-tittel og metabeskrivelse, og råd
// om fokusord, adresse, overskrifter, bilder, lenker, like titler, kort svar, spørsmål og svar, schema-type, forfatter,
// fakta og struktur. Alt er råd (grønn, gul, rød); ingenting stopper publisering. Indekseringsvakten (noindex eller
// kanonisk URL til et annet domene på en publisert side) setter begge scorene til høyst 20 og viser et rødt varsel.
// Reglene og tallene ligger i rules.ts.
//
// Laget for Attitude Tattoo Studio (Tor), flyttet til kit-en i 1.8.0. Hva nettsiden viser (H1, fanetittel, adresse,
// hvilke felt som er brødtekst og bilder) har standardsvar her, og prosjektet kan overstyre dem med seo.hooks
// (se README, «SEO-sjekk i editoren»). Hooks-filen kjører i nettleseren i admin.
import * as React from "react";
import { seo, hooks as siteHooks } from "virtual:emdash-kit/seo";
import { NAME_FIELDS, nameInTitle, titleWithName } from "./title";
import {
	LIMITS,
	INDEX_GUARD_CAP,
	SITE,
	type Check,
	type Heading,
	type ImageRef,
	type Level,
	type OgImage,
	authorDateChecks,
	capScore,
	collectImages,
	collectLinks,
	collectProse,
	factChecks,
	faqChecks,
	indexGuard,
	internalLinkChecks,
	metaOgChecks,
	ogImageChecks,
	schemaTypeChecks,
	scoreAi,
	shortAnswerChecks,
	structureChecks,
	gradeDescription,
	gradeTitle,
	headingChecks,
	imageChecks,
	keywordChecks,
	linkChecks,
	normalize,
	parseSynonyms,
	ptHeadings,
	scoreSeo,
	slugChecks,
} from "./rules";

// ---------- Typer fra EmDash (bare det panelet bruker) ----------

type Fields = Record<string, unknown>;
interface FieldDefinition {
	slug: string;
	label: string;
	type: string;
}
interface DraftSnapshot {
	revision: string;
	readOnly: boolean;
	fields: Fields;
	fieldDefinitions: FieldDefinition[];
}
interface EditorDraft {
	get(): DraftSnapshot;
}
interface Entry {
	id: string;
	slug: string | null;
	status: string;
	locale?: string | null;
	data: Fields;
	updatedAt?: string | null;
	seo?: { title?: string | null; description?: string | null; image?: string | null; canonical?: string | null; noIndex?: boolean } | null;
}
interface PanelProps {
	collection: string;
	entry: Entry;
	locale?: string;
	editorDraft?: EditorDraft;
}

// ---------- Nettstedet (fra defineKit({ seo })) ----------

const COLLECTIONS = Object.keys(seo.collections);
type Collection = string;

// Nettstedets egne domener: hoveddomenet (seo.domain, ellers adressen admin vises på), med og uten www, og seo.hosts
const ownHosts = (() => {
	const base = [seo.domain, typeof location !== "undefined" ? location.hostname : "", ...seo.hosts].map((h) => String(h ?? "").trim().toLowerCase()).filter(Boolean);
	const out: string[] = [];
	for (const h of base) for (const v of [h, h.startsWith("www.") ? h.slice(4) : `www.${h}`]) if (!out.includes(v)) out.push(v);
	return out;
})();
Object.assign(SITE, {
	hosts: ownHosts,
	places: seo.places,
	brand: seo.brand,
	schemaTypes: Object.fromEntries(Object.entries(seo.collections).map(([slug, c]) => [slug, c.schemaTypes])),
	articles: seo.articles,
	people: seo.people?.collection ?? "",
});

// SEO- og AI-feltene (samme slugger som Attitude, så innholdet der virker videre)
const F = { keyword: "fokusord", synonyms: "fokusord_synonymer", shortAnswer: "kort_svar", faq: "faq", schemaType: "schema_type", author: "forfatter" } as const;
const AI_FIELDS = new Set<string>([...Object.values(F), ...Object.values(NAME_FIELDS)]);

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const isObj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);

// ---------- Hva nettsiden viser: standardsvar, som prosjektet kan overstyre med seo.hooks ----------

/** Det hooks-funksjonene får. Returnerer en hook undefined, brukes standardsvaret. */
export interface SeoContext {
	collection: string;
	fields: Fields;
	slug: string;
	locale: string;
	/** Feltnavnene i admin (slug → etikett) */
	labels: Record<string, string>;
	/** SEO-tittelen fra SEO-panelet (tom hvis ikke satt) */
	seoTitle: string;
	/** Skal nettstedets navn stå bak tittelen (samlingens standard og avkrysningen i admin)? */
	nameInTitle: boolean;
}

/** Feltene med innhold (alt utenom SEO- og AI-feltene og adressen) */
function contentEntries(fields: Fields): [string, unknown][] {
	return Object.entries(fields).filter(([k]) => !AI_FIELDS.has(k) && !k.startsWith("seo.") && k !== "slug" && k !== "updatedAt");
}

/** Overskrifter (h1–h6) i alle portableText-lister i en verdi, også inne i blokker og repeatere */
function allHeadings(value: unknown, out: Heading[] = []): Heading[] {
	if (Array.isArray(value)) {
		out.push(...ptHeadings(value));
		for (const v of value) if (isObj(v) && v._type !== "block") allHeadings(v, out);
	} else if (isObj(value)) {
		for (const [k, v] of Object.entries(value)) if (k !== "markDefs" && k !== "asset" && k !== "meta") allHeadings(v, out);
	}
	return out;
}

/** Er verdien et bildefelt (med mimeType image/…)? */
const isImageValue = (v: unknown) => isObj(v) && typeof v.mimeType === "string" && v.mimeType.startsWith("image/") && !!(v.id || v.src);

/** Nettstedets navn bak tittelen, som samlingen og avkrysningen i admin sier (title.ts), med mindre det står der allerede */
const withBrand = (t: string, c: SeoContext) =>
	titleWithName(t, { [NAME_FIELDS.add]: c.nameInTitle }, { name: seo.siteName ?? seo.brand, defaultOn: false, separator: seo.collections[c.collection]?.titleSeparator });

/** Samlingens standard for navnet bak tittelen (seo.collections.<samling>.nameInTitle, standard på) */
const nameDefault = (collection: string) => seo.collections[collection]?.nameInTitle ?? true;

const defaults = {
	h1: (c: SeoContext) => str(c.fields.title).trim(),
	/** Fanetittelen (<title>) nettsiden lager av SEO-tittelen, eller av sidetittelen når SEO-tittel er tom */
	title: (c: SeoContext) => withBrand(c.seoTitle || run("h1", c) || c.slug, c),
	path: (c: SeoContext) => {
		const base = seo.paths[c.collection] ?? `/${c.collection}/`;
		const prefix = c.locale && c.locale !== seo.defaultLocale ? `/${c.locale}` : "";
		return `${prefix}${base}${c.slug}/`.replace(/\/{2,}/g, "/");
	},
	headings: (c: SeoContext): Heading[] => {
		const h1 = run("h1", c);
		return [...(h1 ? [{ level: 1, text: h1 }] : []), ...contentEntries(c.fields).flatMap(([, v]) => allHeadings(v))];
	},
	body: (c: SeoContext): unknown[] => contentEntries(c.fields).map(([, v]) => v),
	images: (c: SeoContext): ImageRef[] => contentEntries(c.fields).flatMap(([k, v]) => collectImages(v, c.labels[k] || k)),
	/** Bildefeltet som blir delingsbildet (og:image) når SEO-bilde ikke er satt */
	shareImage: (c: SeoContext) => {
		if (isImageValue(c.fields.featured_image)) return "featured_image";
		return contentEntries(c.fields).find(([, v]) => isImageValue(v))?.[0] ?? "";
	},
	/** Teksten nettsiden bruker som metabeskrivelse når SEO-beskrivelsen er tom */
	description: (c: SeoContext) => str(c.fields.excerpt).trim(),
	/** Spørsmål og svar som står på siden fra før (ikke i feltet faq), f.eks. blokker på en FAQ-side */
	faqOnPage: (_c: SeoContext) => 0,
	/** En merknad øverst i panelet, f.eks. at siden ikke vises på nettsiden */
	note: (_c: SeoContext): string | null => null,
};
type HookName = keyof typeof defaults;
type HookResult<K extends HookName> = ReturnType<(typeof defaults)[K]>;

function run<K extends HookName>(name: K, c: SeoContext): HookResult<K> {
	const own = (siteHooks as Record<string, unknown>)[name];
	if (typeof own === "function") {
		try {
			const v = own(c, defaults[name]);
			if (v !== undefined) return v as HookResult<K>;
		} catch (error) {
			console.warn(`[emdash-kit] seo.hooks ${name}:`, error);
		}
	}
	return (defaults[name] as (c: SeoContext) => HookResult<K>)(c);
}

// ---------- SEO- og AI-feltene på samlingen (knappen «Legg til feltene», bare for administratorer) ----------
// Samme felt som Attitude la til med scripts/legg-til-seo-felt.mjs. Bare nye, valgfrie felt: ingenting endres eller
// slettes, og felt som finnes hoppes over.

function fieldDefs(collection: string) {
	const c = seo.collections[collection];
	const defs: Record<string, unknown>[] = [
		{ slug: F.keyword, label: "Fokusord (det folk søker etter, for SEO-sjekken)", type: "string" },
		{ slug: F.synonyms, label: "Fokusord, synonymer (skill med komma)", type: "string" },
		{ slug: F.shortAnswer, label: "Kort svar (40–60 ord: hva siden svarer på, vises øverst og brukes av AI-søk)", type: "text" },
		{
			slug: F.faq,
			label: "Spørsmål og svar (FAQ, vises på siden og som FAQPage for Google og AI-søk)",
			type: "repeater",
			// Valgfrie underfelt, så en tom rad ikke stopper autolagring (tomme rader vises ikke)
			validation: { subFields: [{ slug: "sporsmal", label: "Spørsmål", type: "string" }, { slug: "svar", label: "Svar", type: "text" }], maxItems: 20 },
		},
	];
	if (c?.schemaTypes.length)
		defs.push({ slug: F.schemaType, label: "Schema-type (hva siden er, for Google og AI-søk)", type: "select", translatable: false, validation: { options: [...c.schemaTypes] } });
	if (c?.author) defs.push({ slug: F.author, label: "Forfatter (navnet på personen som skrev teksten)", type: "string", translatable: false });
	// Avkrysningen går mot samlingens standard, så en tom boks alltid betyr standarden (title.ts)
	const name = seo.siteName ?? seo.brand;
	defs.push(
		nameDefault(collection)
			? { slug: NAME_FIELDS.remove, label: `Uten «${name}» bak tittelen (i fanen og i Google)`, type: "boolean", translatable: false }
			: { slug: NAME_FIELDS.add, label: `Med «${name}» bak tittelen (i fanen og i Google)`, type: "boolean", translatable: false },
	);
	return defs;
}
const FIELD_SLUGS = (collection: string) => fieldDefs(collection).map((d) => String(d.slug));

function AddFields({ collection, missing }: { collection: string; missing: string[] }) {
	const role = (globalThis as { __ekUser?: { role?: number; viewAs?: unknown } }).__ekUser;
	const isAdmin = (role?.role ?? 0) >= 50 && !role?.viewAs;
	const [state, setState] = React.useState<"idle" | "busy" | "done" | "error">("idle");
	const [error, setError] = React.useState("");
	const name = (seo.plurals[collection] ?? collection).toLowerCase();
	if (!isAdmin)
		return <p className="aseo-note">Noen SEO-felt mangler på denne samlingen ({missing.join(", ")}). En administrator kan legge dem til her.</p>;
	const add = async () => {
		setState("busy");
		setError("");
		try {
			const api = async (path: string, init: RequestInit = {}) => {
				const res = await fetch(`/_emdash/api${path}`, { ...init, credentials: "same-origin", headers: { "Content-Type": "application/json", "X-EmDash-Request": "1" } });
				const body = await res.json().catch(() => null);
				if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(body?.error ?? body ?? "")}`.slice(0, 200));
				return body?.data ?? body;
			};
			const existing = await api(`/schema/collections/${collection}/fields`);
			const list: { slug: string }[] = Array.isArray(existing) ? existing : (existing?.items ?? existing?.fields ?? []);
			const have = new Set(list.map((f) => f.slug));
			for (const def of fieldDefs(collection)) {
				if (have.has(String(def.slug))) continue;
				await api(`/schema/collections/${collection}/fields`, { method: "POST", body: JSON.stringify({ validation: null, ...def }) });
			}
			setState("done");
		} catch (e) {
			setError(e instanceof Error ? e.message : String(e));
			setState("error");
		}
	};
	if (state === "done") return <p className="aseo-note">Feltene er lagt til. Last inn siden på nytt for å se dem i skjemaet.</p>;
	return (
		<div className="aseo-add" data-aseo-add>
			<p className="aseo-note" style={{ marginBottom: 6 }}>
				Noen SEO- og AI-felt mangler på {name} ({missing.join(", ")}). Uten dem sjekkes resten som vanlig.
			</p>
			<button type="button" onClick={add} disabled={state === "busy"}>
				{state === "busy" ? "Legger til …" : "Legg til feltene"}
			</button>
			{state === "error" && <p className="aseo-note" style={{ color: "#a40e26" }}>Fikk ikke lagt til feltene: {error}</p>}
		</div>
	);
}

// ---------- Måling av tekst (Google bruker Arial) ----------

let canvas: HTMLCanvasElement | null = null;
function measure(text: string, font: string): number {
	if (!canvas) canvas = document.createElement("canvas");
	const ctx = canvas.getContext("2d");
	if (!ctx) return text.length * 9;
	ctx.font = font;
	return Math.round(ctx.measureText(text).width);
}

/** Kutter teksten ved siste hele ord som får plass med « …» innenfor maxPx */
function truncate(text: string, font: string, maxPx: number): { text: string; cut: boolean } {
	if (measure(text, font) <= maxPx) return { text, cut: false };
	const words = text.split(/(\s+)/);
	let out = "";
	for (const w of words) {
		if (measure((out + w).trimEnd() + " …", font) > maxPx) break;
		out += w;
	}
	if (!out.trim()) {
		// Ett langt ord: kutt på tegn
		let i = text.length;
		while (i > 0 && measure(text.slice(0, i) + "…", font) > maxPx) i--;
		return { text: text.slice(0, i) + "…", cut: true };
	}
	return { text: out.trimEnd() + " …", cut: true };
}

// ---------- Like titler og beskrivelser (lagrede oppføringer, samme språk) ----------

interface Other {
	collection: string;
	id: string;
	name: string;
	/** Kortnavn (personsamlingen, seo.people.shortField) */
	short: string;
	title: string;
	description: string;
}
const cache = new Map<string, { at: number; items: Promise<Other[]> }>();

async function fetchAll(collection: string, locale: string): Promise<Other[]> {
	const out: Other[] = [];
	let cursor = "";
	for (let page = 0; page < 20; page++) {
		const q = new URLSearchParams({ locale, limit: "100" });
		if (cursor) q.set("cursor", cursor);
		const res = await fetch(`/_emdash/api/content/${collection}?${q}`, { credentials: "same-origin", headers: { "X-EmDash-Request": "1" } });
		if (!res.ok) throw new Error(`HTTP ${res.status}`);
		const body = await res.json();
		const data = body?.data ?? body;
		for (const it of arr(data?.items)) {
			if (it?.status === "trashed") continue;
			out.push({
				collection,
				id: it.id,
				name: str(it.data?.title) || str(it.slug),
				short: seo.people?.shortField ? str(it.data?.[seo.people.shortField]) : "",
				title: str(it.seo?.title),
				description: str(it.seo?.description),
			});
		}
		cursor = data?.nextCursor ?? "";
		if (!cursor) break;
	}
	return out;
}

function loadOthers(locale: string): Promise<Other[]> {
	const hit = cache.get(locale);
	if (hit && Date.now() - hit.at < 60_000) return hit.items;
	// Personsamlingen hentes også når den ikke har SEO-sjekk selv (navnene brukes om forfatter og fakta)
	const all = [...new Set([...COLLECTIONS, ...(seo.people ? [seo.people.collection] : [])])];
	const items = Promise.all(all.map((c) => fetchAll(c, locale))).then((lists) => lists.flat());
	items.catch(() => cache.delete(locale));
	cache.set(locale, { at: Date.now(), items });
	return items;
}

function useOthers(locale: string) {
	const [state, setState] = React.useState<{ items: Other[] | null; error: boolean }>({ items: null, error: false });
	React.useEffect(() => {
		let live = true;
		const load = () =>
			loadOthers(locale).then(
				(items) => live && setState({ items, error: false }),
				() => live && setState((s) => ({ items: s.items, error: true })),
			);
		load();
		const timer = setInterval(load, 60_000);
		return () => {
			live = false;
			clearInterval(timer);
		};
	}, [locale]);
	return state;
}

function duplicateChecks(others: Other[] | null, error: boolean, entryId: string, title: string, description: string): Check[] {
	if (error && !others) return [{ id: "dup", level: "info", text: "Fikk ikke hentet de andre sidene, så like titler er ikke sjekket." }];
	if (!others) return [{ id: "dup", level: "info", text: "Sjekker om andre sider har samme tittel eller beskrivelse …" }];
	const rest = others.filter((o) => o.id !== entryId && COLLECTIONS.includes(o.collection));
	const out: Check[] = [];
	const name = (o: Other) => `${seo.labels[o.collection] ?? o.collection} «${o.name}»`;
	if (title.trim()) {
		const same = rest.filter((o) => o.title && normalize(o.title) === normalize(title));
		if (same.length) out.push({ id: "dup-title", level: "red", text: `Samme SEO-tittel som ${same.slice(0, 2).map(name).join(" og ")}. Hver side bør ha sin egen.` });
	}
	if (description.trim()) {
		const same = rest.filter((o) => o.description && normalize(o.description) === normalize(description));
		if (same.length)
			out.push({ id: "dup-desc", level: "red", text: `Samme metabeskrivelse som ${same.slice(0, 2).map(name).join(" og ")}. Hver side bør ha sin egen.` });
	}
	if (!out.length) out.push({ id: "dup", level: "green", text: "Ingen andre sider på samme språk har samme SEO-tittel eller beskrivelse." });
	return out;
}

// ---------- Skjul den gamle telleren «x/160 tegn» under metabeskrivelsen ----------
// Telleren ligger i EmDash sitt SEO-panel (<p id="…-count">), koblet til tekstfeltet med aria-describedby.
// Vi skjuler den bare når teksten ser ut som «123/160 …»; endrer EmDash oppsettet, blir den bare stående.

function useHideCoreCounter() {
	React.useEffect(() => {
		const hidden = new Set<HTMLElement>();
		const scan = () => {
			for (const area of document.querySelectorAll<HTMLTextAreaElement>('textarea[aria-describedby$="-count"]')) {
				const id = area.getAttribute("aria-describedby");
				const el = id ? document.getElementById(id) : null;
				if (!el || hidden.has(el) || !/^\s*\d+\s*\/\s*160\b/.test(el.textContent ?? "")) continue;
				el.style.display = "none";
				hidden.add(el);
			}
		};
		scan();
		const obs = new MutationObserver(scan);
		obs.observe(document.body, { childList: true, subtree: true });
		return () => {
			obs.disconnect();
			hidden.forEach((el) => (el.style.display = ""));
		};
	}, []);
}

// ---------- Indeksering fra EmDash sitt SEO-panel (noindex og kanonisk URL) ----------
// Bryteren «Skjul for søkemotorer» og feltet «Kanonisk URL» er ikke med i editorDraft. De leses fra skjemaet i
// sidefeltet (hvert halve sekund), så varselet kommer med en gang; finnes de ikke i skjemaet, brukes det som er lagret.

function readSwitch(el: Element | null): boolean | null {
	if (!el) return null;
	const aria = el.getAttribute("aria-checked");
	if (aria === "true" || aria === "false") return aria === "true";
	if (el instanceof HTMLInputElement) return el.checked;
	if (el.hasAttribute("data-checked")) return true;
	if (el.hasAttribute("data-unchecked")) return false;
	const input = el.querySelector("input[type=checkbox]") as HTMLInputElement | null;
	return input ? input.checked : null;
}

function useDomIndexing(): { noIndex: boolean | null; canonical: string | null } {
	const [state, setState] = React.useState<{ noIndex: boolean | null; canonical: string | null }>({ noIndex: null, canonical: null });
	React.useEffect(() => {
		const read = () => {
			const sw = document.querySelector('[aria-label="Skjul for søkemotorer"], [aria-label="Hide from search engines"]');
			const can = document.querySelector<HTMLInputElement>('input[aria-label="Kanonisk URL"], input[aria-label="Canonical URL"]');
			const next = { noIndex: readSwitch(sw), canonical: can ? can.value : null };
			setState((s) => (s.noIndex === next.noIndex && s.canonical === next.canonical ? s : next));
		};
		read();
		const timer = setInterval(read, 500);
		return () => clearInterval(timer);
	}, []);
	return state;
}

// ---------- Nettstedet: llms.txt (én gang per økt, teller ikke i scorene) ----------

interface SiteStatus {
	llms: "ok" | "missing" | "loading";
	llmsLinks: number;
}
let sitePromise: Promise<SiteStatus> | null = null;
function loadSite(): Promise<SiteStatus> {
	if (!sitePromise)
		sitePromise = fetch("/llms.txt", { credentials: "same-origin" })
			.then(async (res) => {
				const text = res.ok ? await res.text() : "";
				const ok = res.ok && /^#\s/m.test(text);
				return { llms: ok ? "ok" : "missing", llmsLinks: ok ? (text.match(/^- \[/gm) ?? []).length : 0 } as SiteStatus;
			})
			.catch(() => ({ llms: "missing", llmsLinks: 0 }) as SiteStatus);
	return sitePromise;
}
function useSite(): SiteStatus {
	const [s, setS] = React.useState<SiteStatus>({ llms: "loading", llmsLinks: 0 });
	React.useEffect(() => {
		let live = true;
		loadSite().then((v) => live && setS(v));
		return () => {
			live = false;
		};
	}, []);
	return s;
}

// ---------- Delingsbildet nettsiden bruker (og:image) ----------

function imageInfo(v: unknown): { width?: number; height?: number; mimeType?: string; size?: number } | null {
	if (!v || typeof v !== "object") return null;
	const o = v as Record<string, any>;
	if (!o.id && !o.src) return null;
	const num = (x: unknown) => (typeof x === "number" && x > 0 ? x : undefined);
	return { width: num(o.width ?? o.meta?.width), height: num(o.height ?? o.meta?.height), mimeType: str(o.mimeType) || undefined, size: num(o.size ?? o.meta?.size) };
}

function ogImageFor(c: SeoContext, entry: Entry): OgImage {
	if (str(entry.seo?.image).trim()) return { source: "own", label: "SEO-bilde" };
	const field = run("shareImage", c);
	const info = field ? imageInfo(c.fields[field]) : null;
	if (info) return { source: "fallback", label: c.labels[field] || field, ...info };
	// Uten bilde bruker nettsiden standardbildet sitt (i prosjektets layout)
	return { source: "default" };
}

// ---------- Utkastet, lest hvert halve sekund ----------

function useDraft(props: PanelProps): { fields: Fields; defs: FieldDefinition[]; live: boolean } {
	const initial = React.useMemo<Fields>(
		() => ({
			...props.entry.data,
			slug: props.entry.slug,
			"seo.title": props.entry.seo?.title ?? null,
			"seo.description": props.entry.seo?.description ?? null,
		}),
		[props.entry],
	);
	const [state, setState] = React.useState<{ fields: Fields; defs: FieldDefinition[]; live: boolean }>({ fields: initial, defs: [], live: false });
	const last = React.useRef("");
	React.useEffect(() => {
		const draft = props.editorDraft;
		if (!draft) return;
		const read = () => {
			try {
				const snap = draft.get();
				const key = snap.revision || JSON.stringify(snap.fields);
				if (key === last.current) return;
				last.current = key;
				setState({ fields: snap.fields ?? {}, defs: snap.fieldDefinitions ?? [], live: true });
			} catch {
				// Editoren er på vei bort; neste runde prøver igjen
			}
		};
		read();
		const timer = setInterval(read, 500);
		return () => clearInterval(timer);
	}, [props.editorDraft]);
	return state;
}

// ---------- Visning ----------

const COLORS: Record<Level, { fg: string; bg: string; dot: string; label: string }> = {
	green: { fg: "#116329", bg: "#dafbe1", dot: "#1a7f37", label: "Bra" },
	yellow: { fg: "#7d4e00", bg: "#fff4d4", dot: "#d4a72c", label: "Kan bli bedre" },
	red: { fg: "#a40e26", bg: "#ffebe9", dot: "#cf222e", label: "Bør fikses" },
	info: { fg: "#3d444d", bg: "#eef1f4", dot: "#8c959f", label: "Til info" },
};

const CSS = `
.aseo{font-size:13px;line-height:1.45;display:flex;flex-direction:column;gap:14px}
.aseo h4{margin:0 0 6px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;opacity:.7}
.aseo-badge{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:600;white-space:nowrap}
.aseo-dot{width:8px;height:8px;border-radius:50%;flex:none;display:inline-block}
.aseo-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.aseo-sub{font-size:12px;opacity:.75}
.aseo-bar{position:relative;height:6px;border-radius:3px;background:rgba(127,127,127,.18);margin:6px 0 4px;overflow:hidden}
.aseo-bar>span{position:absolute;left:0;top:0;bottom:0;border-radius:3px}
.aseo-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.aseo-list li{display:flex;gap:8px;align-items:flex-start}
.aseo-list li .aseo-dot{margin-top:5px}
.aseo-tabs{display:inline-flex;border:1px solid rgba(127,127,127,.35);border-radius:6px;overflow:hidden}
.aseo-tabs button{border:0;background:transparent;padding:2px 10px;font-size:12px;cursor:pointer;color:inherit}
.aseo-tabs button[aria-pressed=true]{background:rgba(127,127,127,.18);font-weight:600}
.aseo-serp-wrap{border:1px solid rgba(127,127,127,.25);border-radius:8px;background:#fff;overflow:hidden;margin-top:6px}
.aseo-serp{font-family:Arial,sans-serif;color:#202124;padding:10px 12px}
.aseo-serp .site{display:flex;align-items:center;gap:10px;margin-bottom:4px}
.aseo-serp .fav{flex:none;width:26px;height:26px;border-radius:50%;background:#f1f3f4;border:1px solid #dadce0;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;color:#202124}
.aseo-serp .name{font-size:13px;line-height:18px;color:#202124}
.aseo-serp .url{font-size:12px;line-height:18px;color:#4d5156;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.aseo-serp .t{font-size:17px;line-height:22px;color:#1a0dab;margin:0 0 3px;font-weight:400}
.aseo-serp .d{font-size:13px;line-height:19px;color:#4d5156}
.aseo-serp .empty{color:#9aa0a6;font-style:italic}
.aseo-tips{margin:0;padding-left:18px}
.aseo-note{font-size:12px;opacity:.75;margin:0}
.aseo-score{display:flex;flex-direction:column;align-items:center;gap:2px;margin:2px 0 4px}
.aseo-score-ring{position:relative;width:88px;height:88px}
.aseo-score-ring svg{display:block}
.aseo-score-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:700;line-height:1;letter-spacing:-0.03em}
.aseo-score-label{font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:.04em;opacity:.8;margin-top:2px;text-align:center}
.aseo-scores{display:flex;justify-content:space-around;gap:8px;flex-wrap:wrap}
.aseo-scores>.aseo-score{flex:1 1 110px;min-width:0}
.aseo-guard{border:1px solid #cf222e;background:#ffebe9;color:#a40e26;border-radius:8px;padding:10px 12px}
.aseo-guard strong{display:block;margin-bottom:4px}
.aseo-guard ul{margin:4px 0;padding-left:18px}
.aseo-part{margin:6px 0 -4px;padding-top:10px;border-top:1px solid rgba(127,127,127,.25);font-size:13px;font-weight:700}
.aseo-site{display:flex;gap:8px;align-items:flex-start;font-size:12px}
.aseo-site .aseo-dot{margin-top:4px}
.aseo-add button{font:inherit;font-size:12px;font-weight:600;padding:4px 10px;border-radius:6px;border:1px solid rgba(127,127,127,.45);background:transparent;color:inherit;cursor:pointer}
.aseo-add button:disabled{opacity:.6;cursor:default}
`;

function ScoreGauge({ kind, label, score, level, used, uncapped }: { kind: string; label: string; score: number; level: "green" | "yellow" | "red"; used: number; uncapped?: number }) {
	const c = COLORS[level];
	const size = 88;
	const stroke = 8;
	const r = (size - stroke) / 2;
	const circ = 2 * Math.PI * r;
	const filled = (Math.max(0, Math.min(100, score)) / 100) * circ;
	return (
		<div className="aseo-score" data-aseo-score={score} data-aseo-kind={kind} data-level={level} data-used={used}>
			<div className="aseo-score-ring">
				<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
					<circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(127,127,127,.18)" strokeWidth={stroke} />
					<circle
						cx={size / 2}
						cy={size / 2}
						r={r}
						fill="none"
						stroke={c.dot}
						strokeWidth={stroke}
						strokeLinecap="round"
						strokeDasharray={`${filled} ${circ}`}
						transform={`rotate(-90 ${size / 2} ${size / 2})`}
						style={{ transition: "stroke-dasharray .35s ease, stroke .2s ease" }}
					/>
				</svg>
				<div className="aseo-score-num" style={{ color: c.fg }}>
					{score}
				</div>
			</div>
			<div className="aseo-score-label" style={{ color: c.fg }}>
				{label}
			</div>
			<p className="aseo-note" style={{ textAlign: "center" }}>
				Veiledende · {used === 1 ? "1 sjekk" : `${used} sjekker`}
				{uncapped !== undefined && uncapped > score ? ` · ${uncapped} uten vakten` : ""}
			</p>
			<span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
				{c.label}
			</span>
		</div>
	);
}

function Badge({ level, children }: { level: Level; children?: React.ReactNode }) {
	const c = COLORS[level];
	return (
		<span className="aseo-badge" style={{ color: c.fg, background: c.bg }}>
			<span className="aseo-dot" style={{ background: c.dot }} />
			{children ?? c.label}
		</span>
	);
}

function CheckList({ checks }: { checks: Check[] }) {
	return (
		<ul className="aseo-list">
			{checks.map((c) => (
				<li key={c.id} data-check={c.id} data-level={c.level}>
					<span className="aseo-dot" style={{ background: COLORS[c.level].dot }} title={COLORS[c.level].label} />
					<span>
						<span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
							{COLORS[c.level].label}:{" "}
						</span>
						{c.text}
					</span>
				</li>
			))}
		</ul>
	);
}

function Meter(props: {
	label: string;
	level: Level;
	chars: number;
	px: number;
	maxPx: number;
	marks: number[];
	recommended: string;
	notes: React.ReactNode[];
}) {
	const c = COLORS[props.level];
	return (
		<div data-aseo-meter={props.label} data-level={props.level}>
			<div className="aseo-row">
				<strong>{props.label}</strong>
				<Badge level={props.level}>
					{props.chars} tegn · {props.px} px
				</Badge>
			</div>
			<div className="aseo-bar" aria-hidden="true">
				<span style={{ width: `${Math.min(100, (props.px / props.maxPx) * 100)}%`, background: c.dot }} />
				{props.marks.map((m) => (
					<i key={m} style={{ position: "absolute", left: `${(m / props.maxPx) * 100}%`, top: 0, bottom: 0, width: 1, background: "rgba(0,0,0,.35)" }} />
				))}
			</div>
			<div className="aseo-sub">{props.recommended}</div>
			{props.notes.map((n, i) => (
				<div key={i} className="aseo-sub" style={{ marginTop: 2 }}>
					{n}
				</div>
			))}
		</div>
	);
}

function Serp({ mode, title, description, url, descriptionIsAuto }: { mode: "desktop" | "mobile"; title: string; description: string; url: string; descriptionIsAuto: boolean }) {
	// Teksten kuttes der Google kutter (målt i Arial 20 px / 14 px), men vises i en lesbar størrelse i sidefeltet
	const t = truncate(title, LIMITS.title.font, LIMITS.title.pxGreen);
	const d = truncate(description, LIMITS.description.font, mode === "desktop" ? LIMITS.description.pxGreen : LIMITS.description.pxMobile);
	return (
		<div className="aseo-serp-wrap" style={mode === "mobile" ? { maxWidth: 300 } : undefined}>
			<div className="aseo-serp">
				<div className="site">
					<span className="fav">{seo.icon ? <img src={seo.icon} alt="" width={18} height={18} style={{ objectFit: "contain" }} /> : (seo.brand || "?").slice(0, 1).toUpperCase()}</span>
					<div style={{ minWidth: 0 }}>
						<div className="name">{seo.brand}</div>
						<div className="url">{url}</div>
					</div>
				</div>
				<div className="t">{t.text || <span className="empty">Ingen tittel</span>}</div>
				<div className="d">
					{d.text ? (
						<span style={descriptionIsAuto ? { opacity: 0.6 } : undefined}>{d.text}</span>
					) : (
						<span className="empty">Ingen metabeskrivelse. Google velger da en tekst fra siden selv.</span>
					)}
				</div>
			</div>
		</div>
	);
}

function Group({ title, checks }: { title: string; checks: Check[] }) {
	if (!checks.length) return null;
	return (
		<section>
			<h4>{title}</h4>
			<CheckList checks={checks} />
		</section>
	);
}

function SeoFeedbackPanel(props: PanelProps) {
	useHideCoreCounter();
	const collection = props.collection as Collection;
	const locale = props.locale || props.entry.locale || seo.defaultLocale;
	const { fields, defs, live } = useDraft(props);
	const others = useOthers(locale);
	const dom = useDomIndexing();
	const site = useSite();
	const [mode, setMode] = React.useState<"desktop" | "mobile">("desktop");

	const labels = React.useMemo(() => Object.fromEntries(defs.map((d) => [d.slug, d.label])), [defs]);
	const slug = str(fields.slug).trim();
	const seoTitle = str(fields["seo.title"]).trim();
	const seoDescription = str(fields["seo.description"]).trim();
	const ctx: SeoContext = { collection, fields, slug, locale, labels, seoTitle, nameInTitle: nameInTitle(fields, nameDefault(collection)) };
	const titleIsFallback = !seoTitle;
	const effectiveTitle = run("title", ctx);
	const autoDescription = run("description", ctx);

	const titlePx = measure(effectiveTitle, LIMITS.title.font);
	const titleLevel = gradeTitle(effectiveTitle.length, titlePx);
	const descPx = measure(seoDescription, LIMITS.description.font);
	const descLevel = gradeDescription(seoDescription.length, descPx);

	const titleNotes: React.ReactNode[] = [];
	if (titleIsFallback) titleNotes.push(<>SEO-tittel er tom, så nettsiden bruker sidetittelen: «{effectiveTitle}». Skriv gjerne en egen.</>);
	if (titlePx > LIMITS.title.pxGreen) titleNotes.push(<>Google kutter titler bredere enn ca. {LIMITS.title.pxGreen} px.</>);
	const descNotes: React.ReactNode[] = [];
	if (!seoDescription) descNotes.push(<>Metabeskrivelsen er tom. Google velger da en tekst fra siden selv.</>);
	else if (descPx > LIMITS.description.pxMobile && descPx <= LIMITS.description.pxGreen) descNotes.push(<>Over ca. {LIMITS.description.pxMobile} px: kan kuttes på mobil.</>);
	else if (descPx > LIMITS.description.pxGreen) descNotes.push(<>Over ca. {LIMITS.description.pxGreen} px: kuttes på PC og mobil.</>);

	const headings = run("headings", ctx);
	const h1 = headings.filter((h) => h.level === 1).map((h) => h.text);

	const has = (s: string) => s in fields || defs.some((d) => d.slug === s);
	const hasKeywordField = has(F.keyword);
	const keyword = str(fields[F.keyword]).trim();
	let kwChecks: Check[];
	if (!hasKeywordField)
		kwChecks = [{ id: "kw", level: "info", text: "Feltet Fokusord finnes ikke på denne samlingen ennå. Når det er lagt til, sjekkes tittel, beskrivelse og H1 mot det." }];
	else if (!keyword)
		kwChecks = [{ id: "kw", level: "info", text: "Skriv et fokusord (det folk søker etter) i feltet Fokusord, så sjekkes tittel, beskrivelse og H1 mot det." }];
	else
		kwChecks = keywordChecks({
			keyword,
			synonyms: parseSynonyms(fields[F.synonyms]),
			title: effectiveTitle,
			description: seoDescription,
			h1,
		});

	const isPeople = !!seo.people && collection === seo.people.collection;
	const slugList = slugChecks(slug, { names: isPeople, savedSlug: props.entry.slug ?? "", published: props.entry.status === "published" });
	const headingList = headingChecks(headings, effectiveTitle);
	const images = run("images", ctx);
	const imageList = images.length ? imageChecks(images) : [{ id: "alt", level: "info" as Level, text: "Ingen bilder å sjekke." }];
	const body = run("body", ctx);
	const links = body.flatMap((v) => collectLinks(v));
	const linkList = linkChecks(links);
	const dupList = duplicateChecks(others.items, others.error, props.entry.id, seoTitle, seoDescription);

	// ---------- AI-synlighet ----------
	const shortAnswer = str(fields[F.shortAnswer]).trim();
	const faqRows = arr(fields[F.faq]).map((r) => ({ question: str(r?.sporsmal), answer: str(r?.svar) }));
	const faqComplete = faqRows.filter((r) => r.question.trim() && r.answer.trim());
	// Spørsmål som står på siden fra før (f.eks. blokker på en FAQ-side), som nettsiden lager FAQPage av
	const onPageQa = run("faqOnPage", ctx);
	const peopleNames = seo.people ? (others.items ?? []).filter((o) => o.collection === seo.people!.collection).flatMap((o) => [o.name, o.short]).filter(Boolean) : [];
	const prose = body.reduce((p, v) => collectProse(v, p), { paragraphs: [] as string[], subheadings: 0, listItems: 0 });
	const plainText = [h1.join(" "), shortAnswer, ...faqComplete.flatMap((r) => [r.question, r.answer]), ...prose.paragraphs].join(" \n");
	const ogImage = ogImageFor(ctx, props.entry);

	const shortList = shortAnswerChecks(shortAnswer, has(F.shortAnswer));
	const faqList = faqChecks(faqRows, onPageQa, has(F.faq));
	const schemaList = schemaTypeChecks(str(fields[F.schemaType]), collection, faqComplete.length + onPageQa, has(F.schemaType));
	const authorList = authorDateChecks({
		collection,
		author: str(fields[F.author]),
		hasAuthorField: has(F.author),
		peopleNames,
		updatedAt: (props.entry.updatedAt ?? str(props.entry.data?.updatedAt)) || null,
	});
	const factList = factChecks(plainText, peopleNames);
	const structureList = structureChecks(prose, faqComplete.length + onPageQa);
	const metaList = metaOgChecks(seoDescription, ogImage.source);
	const aiLinkList = internalLinkChecks(links);
	const ogList = ogImageChecks(ogImage);

	// ---------- Indekseringsvakten ----------
	const guard = indexGuard({
		published: props.entry.status === "published",
		noIndex: dom.noIndex ?? !!props.entry.seo?.noIndex,
		canonical: dom.canonical ?? str(props.entry.seo?.canonical),
	});

	const note = run("note", ctx);
	const all = [
		...kwChecks, ...slugList, ...headingList, ...imageList, ...linkList, ...dupList, ...ogList,
		...shortList, ...faqList, ...schemaList, ...authorList, ...factList, ...structureList, ...metaList, ...aiLinkList,
	];
	const count = (l: Level) => all.filter((c) => c.level === l).length + (titleLevel === l ? 1 : 0) + (descLevel === l ? 1 : 0);
	const aiScore = capScore(
		scoreAi([
			{ id: "shortAnswer", checks: shortList },
			{ id: "faq", checks: faqList },
			{ id: "schemaType", checks: schemaList },
			{ id: "authorDate", checks: authorList },
			{ id: "facts", checks: factList },
			{ id: "structure", checks: structureList },
			{ id: "metaOg", checks: metaList },
			{ id: "internalLinks", checks: aiLinkList },
		]),
		guard,
	);
	const seoScore = capScore(scoreSeo([
		{ id: "title", level: titleLevel },
		{ id: "description", level: descLevel },
		{ id: "keyword", checks: kwChecks },
		{ id: "slug", checks: slugList },
		{ id: "headings", checks: headingList },
		{ id: "images", checks: imageList },
		{ id: "links", checks: linkList },
		{ id: "duplicates", checks: dupList },
	]), guard);

	const url = [SITE.hosts[0] || "nettstedet", ...run("path", { ...ctx, slug: slug || "…" }).split("/").filter(Boolean)].join(" › ");
	const missing = FIELD_SLUGS(collection).filter((s) => !has(s));

	return (
		<div className="aseo">
			<style>{CSS}</style>
			<div className="aseo-scores">
				<ScoreGauge kind="seo" label="SEO-score" score={seoScore.score} level={seoScore.level} used={seoScore.used} uncapped={seoScore.uncapped} />
				<ScoreGauge kind="ai" label="AI-synlighet" score={aiScore.score} level={aiScore.level} used={aiScore.used} uncapped={aiScore.uncapped} />
			</div>
			{guard.blocked && (
				<div className="aseo-guard" role="alert" data-aseo-guard>
					<strong>Siden er publisert, men skjult for Google og AI-søk</strong>
					<ul>
						{guard.reasons.map((r) => (
							<li key={r}>{r}</li>
						))}
					</ul>
					Begge scorene er satt til høyst {INDEX_GUARD_CAP} til dette er rettet i SEO-feltene over.
				</div>
			)}
			<div className="aseo-row" style={{ justifyContent: "flex-start" }}>
				<Badge level="green">{count("green")} bra</Badge>
				<Badge level="yellow">{count("yellow")} kan bli bedre</Badge>
				<Badge level="red">{count("red")} bør fikses</Badge>
			</div>
			<div className="aseo-site" data-aseo-site={site.llms}>
				<span className="aseo-dot" style={{ background: COLORS[site.llms === "ok" ? "green" : site.llms === "missing" ? "yellow" : "info"].dot }} />
				<span>
					Nettstedet:{" "}
					{site.llms === "loading"
						? "sjekker llms.txt …"
						: site.llms === "ok"
							? `llms.txt finnes (${site.llmsLinks} sider listet for AI-søk). Gjelder hele nettstedet, ikke med i scorene.`
							: "fant ikke llms.txt. Gjelder hele nettstedet, ikke med i scorene."}
				</span>
			</div>
			{!live && <p className="aseo-note">Viser det som er lagret. Endringer i skjemaet vises her når editoren støtter det.</p>}
			{note && <p className="aseo-note">Merk: {note}</p>}
			{missing.length > 0 && <AddFields collection={collection} missing={missing} />}

			<section>
				<div className="aseo-row">
					<h4 style={{ margin: 0 }}>Slik kan det se ut i Google</h4>
					<span className="aseo-tabs" role="group" aria-label="Visning">
						<button type="button" aria-pressed={mode === "desktop"} onClick={() => setMode("desktop")}>
							PC
						</button>
						<button type="button" aria-pressed={mode === "mobile"} onClick={() => setMode("mobile")}>
							Mobil
						</button>
					</span>
				</div>
				<Serp mode={mode} title={effectiveTitle} description={seoDescription || autoDescription} descriptionIsAuto={!seoDescription && !!autoDescription} url={url} />
			</section>

			<Meter
				label={titleIsFallback ? "SEO-tittel (bruker sidetittel)" : "SEO-tittel"}
				level={titleLevel}
				chars={effectiveTitle.length}
				px={titlePx}
				maxPx={LIMITS.title.pxRed}
				marks={[LIMITS.title.pxGreen]}
				recommended={`Anbefalt: ${LIMITS.title.minGreen}–${LIMITS.title.maxGreen} tegn, inntil ca. ${LIMITS.title.pxGreen} px`}
				notes={titleNotes}
			/>
			<Meter
				label="Metabeskrivelse"
				level={descLevel}
				chars={seoDescription.length}
				px={descPx}
				maxPx={LIMITS.description.pxRed}
				marks={[LIMITS.description.pxMobile, LIMITS.description.pxGreen]}
				recommended={`Anbefalt: ${LIMITS.description.minGreen}–${LIMITS.description.maxGreen} tegn`}
				notes={descNotes}
			/>

			<section>
				<h4>Tips</h4>
				<ul className="aseo-tips">
					<li>Viktigste info og søkeord først – Google kan kutte resten.</li>
					<li>Skriv en oppfordring, f.eks. «{seo.callToAction}».</li>
				</ul>
			</section>

			<Group title="Fokusord" checks={kwChecks} />
			<Group title="Adresse (slug)" checks={slugList} />
			<Group title="Overskrifter" checks={headingList} />
			<Group title="Bilder" checks={imageList} />
			<Group title="Lenker" checks={linkList} />
			<Group title="Like titler" checks={dupList} />
			<Group title="Delingsbilde (ikke med i scorene)" checks={ogList} />

			<div className="aseo-part">AI-synlighet</div>
			<Group title="Kort svar" checks={shortList} />
			<Group title="Spørsmål og svar" checks={faqList} />
			<Group title="Schema-type" checks={schemaList} />
			<Group title="Forfatter og sist oppdatert" checks={authorList} />
			<Group title="Fakta" checks={factList} />
			<Group title="Lett å sitere" checks={structureList} />
			<Group title="Metabeskrivelse og delingsbilde" checks={metaList} />
			<Group title="Interne lenker" checks={aiLinkList} />

			<p className="aseo-note">Scorene er veiledende. Alle grenser er anbefalinger, ikke krav. Ingenting her stopper publisering, og det er ikke nødvendig at alt er grønt.</p>
		</div>
	);
}

export const contentEditorPanels = [
	{
		id: "seo-sjekk",
		title: "SEO-sjekk",
		component: SeoFeedbackPanel,
		collections: [...COLLECTIONS],
		order: 10,
	},
];
