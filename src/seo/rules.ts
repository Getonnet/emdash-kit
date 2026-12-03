// Regler for SEO-sjekken i admin (src/seo/admin.tsx). Ren logikk uten React, så tallene er lette å finne og endre.
// Grensene følger SEO-reglene fra SEO-eksperten (nøkternt: anbefalinger, aldri krav, ingen søkeordtetthet i prosent).
// Alle sjekker er råd: grønn, gul eller rød, og ingenting stopper publisering.
// Laget for Attitude Tattoo Studio (Tor), flyttet til kit-en i 1.8.0. Det som er spesielt for nettstedet (domener,
// steder, navnet, samlingene) står i SITE, som panelet fyller ut fra defineKit({ seo }) før sjekkene kjører.

export type Level = "green" | "yellow" | "red" | "info";

/** Nettstedet sjekkene gjelder for (fylles ut av admin.tsx fra kit-oppsettet) */
export const SITE = {
	/** Nettstedets egne domener: interne lenker og kanonisk URL (det første er hoveddomenet) */
	hosts: [] as string[],
	/** Steder som teller som fakta (f.eks. Oslo) */
	places: [] as string[],
	/** Navnet på virksomheten (brand.name); står det i teksten, teller det som fakta */
	brand: "",
	/** Schema-typene som passer per samling (samme som valgene i feltet Schema-type); den første foreslås */
	schemaTypes: {} as Record<string, readonly string[]>,
	/** Samlingen med artikler (får BlogPosting av EmDash uten valgt schema-type) */
	articles: "",
	/** Samlingen der hver oppføring er en person (f.eks. artister), eller tom */
	people: "",
};

export interface Check {
	id: string;
	level: Level;
	text: string;
}

export const LIMITS = {
	title: { font: "20px Arial", minGreen: 30, maxGreen: 60, minYellow: 20, pxGreen: 580, pxRed: 600 },
	description: { font: "14px Arial", minGreen: 120, maxGreen: 155, minYellow: 70, maxYellow: 160, pxGreen: 920, pxMobile: 680, pxRed: 990 },
	slug: { greenWords: [3, 5], greenLength: 60, yellowLength: 75 },
	alt: { min: 5, max: 125 },
} as const;

// ---------- Lengde på tittel og beskrivelse ----------

export function gradeTitle(chars: number, px: number): Level {
	const L = LIMITS.title;
	if (chars === 0 || chars < L.minYellow || px > L.pxRed) return "red";
	if (chars >= L.minGreen && chars <= L.maxGreen && px <= L.pxGreen) return "green";
	return "yellow";
}

export function gradeDescription(chars: number, px: number): Level {
	const L = LIMITS.description;
	if (chars === 0 || chars < L.minYellow || chars > L.maxYellow || px > L.pxRed) return "red";
	if (chars >= L.minGreen && chars <= L.maxGreen && px <= L.pxGreen) return "green";
	return "yellow";
}

// ---------- Fokusord (norsk bøying) ----------

const WORD = /[0-9a-zA-ZæøåÆØÅäöüÄÖÜéèÉÈ]+/g;
// Vanlige norske endelser (bestemt form, flertall, genitiv). Lengste først.
const SUFFIXES = ["ene", "ane", "ens", "ers", "er", "en", "et", "ar", "a", "e", "s"];

export const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

export function stem(word: string): string {
	const w = word.toLowerCase();
	for (const suf of SUFFIXES) {
		if (w.endsWith(suf) && w.length - suf.length >= 4) return w.slice(0, -suf.length);
	}
	return w;
}

interface Token {
	word: string;
	start: number;
}
function tokens(text: string): Token[] {
	const out: Token[] = [];
	for (const m of text.toLowerCase().matchAll(WORD)) out.push({ word: m[0], start: m.index ?? 0 });
	return out;
}

// Et ord i teksten passer med et ord i fokusordet når det starter med stammen (tatovering → tatoveringer, tatoveringen),
// eller, for lange stammer, når stammen står sist i et sammensatt ord (drømmetatoveringen).
function wordMatches(word: string, s: string): boolean {
	if (word.startsWith(s)) return word.length - s.length <= 4;
	if (s.length >= 6) {
		const i = word.lastIndexOf(s);
		return i > 0 && word.length - (i + s.length) <= 4;
	}
	return false;
}

export interface KeywordHit {
	count: number;
	/** Plassen (tegn) der første treff starter, eller -1 */
	first: number;
	/** Hvilket ord (0 = første) treffet starter på */
	firstWord: number;
}

/** Teller treff på et fokusord (ett eller flere ord, i rekkefølge) i en tekst. */
export function findKeyword(text: string, keyword: string): KeywordHit {
	const kw = tokens(keyword).map((t) => stem(t.word));
	const tk = tokens(text);
	const hit: KeywordHit = { count: 0, first: -1, firstWord: -1 };
	if (!kw.length || !tk.length) return hit;
	for (let i = 0; i + kw.length <= tk.length; i++) {
		if (kw.every((s, j) => wordMatches(tk[i + j].word, s))) {
			hit.count++;
			if (hit.first < 0) {
				hit.first = tk[i].start;
				hit.firstWord = i;
			}
			i += kw.length - 1;
		}
	}
	// Flere ord som står hver for seg teller også som at fokusordet finnes (men ikke i telling for overoptimalisering)
	if (hit.count === 0 && kw.length > 1 && kw.every((s) => tk.some((t) => wordMatches(t.word, s)))) {
		const firstTok = tk.find((t) => kw.some((s) => wordMatches(t.word, s)))!;
		return { count: 0, first: firstTok.start, firstWord: tk.indexOf(firstTok) };
	}
	return hit;
}

export const found = (h: KeywordHit) => h.first >= 0;

export function parseSynonyms(raw: unknown): string[] {
	if (typeof raw !== "string") return [];
	return raw
		.split(/[,;\n]/)
		.map((s) => s.trim())
		.filter(Boolean);
}

export interface KeywordInput {
	keyword: string;
	synonyms: string[];
	title: string;
	description: string;
	h1: string[];
}

export function keywordChecks(k: KeywordInput): Check[] {
	const out: Check[] = [];
	const all = [k.keyword, ...k.synonyms];
	const anyHit = (text: string) =>
		all.map((w) => findKeyword(text, w)).filter(found).sort((a, b) => a.first - b.first)[0];

	// Tittel: med, og helst tidlig
	const t = anyHit(k.title);
	if (!t) out.push({ id: "kw-title", level: "red", text: `Fokusordet «${k.keyword}» står ikke i SEO-tittelen.` });
	else {
		const early = t.firstWord <= 2 || t.first <= k.title.length / 3;
		out.push(
			early
				? { id: "kw-title", level: "green", text: "Fokusordet står tidlig i SEO-tittelen." }
				: { id: "kw-title", level: "yellow", text: "Fokusordet står i SEO-tittelen, men langt bak. Flytt det nærmere starten." },
		);
	}
	const tMain = findKeyword(k.title, k.keyword).count;
	if (tMain > 1) out.push({ id: "kw-title-many", level: "yellow", text: `Fokusordet står ${tMain} ganger i tittelen. Én gang holder.` });

	// Beskrivelse
	if (!k.description.trim()) out.push({ id: "kw-desc", level: "red", text: "Metabeskrivelsen er tom, så fokusordet mangler der." });
	else if (!anyHit(k.description)) out.push({ id: "kw-desc", level: "red", text: `Fokusordet «${k.keyword}» står ikke i metabeskrivelsen.` });
	else out.push({ id: "kw-desc", level: "green", text: "Fokusordet står i metabeskrivelsen." });
	const dMain = findKeyword(k.description, k.keyword).count;
	if (dMain > 2) out.push({ id: "kw-desc-many", level: "yellow", text: `Fokusordet står ${dMain} ganger i beskrivelsen. Skriv naturlig, høyst to ganger.` });

	// H1
	if (!k.h1.length) out.push({ id: "kw-h1", level: "red", text: "Siden har ingen H1, så fokusordet mangler der." });
	else if (!k.h1.some((h) => anyHit(h))) out.push({ id: "kw-h1", level: "red", text: `Fokusordet «${k.keyword}» står ikke i hovedoverskriften (H1).` });
	else out.push({ id: "kw-h1", level: "green", text: "Fokusordet står i hovedoverskriften (H1)." });
	return out;
}

// ---------- Slug ----------

const SLUG_OK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function suggestSlug(s: string): string {
	return s
		.toLowerCase()
		.replace(/æ/g, "ae")
		.replace(/ø/g, "o")
		.replace(/å/g, "a")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "");
}

export function slugChecks(slug: string, opts: { names?: boolean; savedSlug?: string; published?: boolean }): Check[] {
	const out: Check[] = [];
	const L = LIMITS.slug;
	if (!slug) return [{ id: "slug", level: "red", text: "Adressen (slug) er tom." }];
	const words = slug.split("-").filter(Boolean).length;
	if (!SLUG_OK.test(slug)) {
		const s = suggestSlug(slug);
		out.push({
			id: "slug",
			level: "red",
			text: `Adressen bør bare ha små bokstaver a–z, tall og bindestrek${s && s !== slug ? `, for eksempel «${s}»` : ""}.`,
		});
	} else if (opts.names) {
		// Personer (f.eks. artister): navnet er adressen, så ett til tre ord er helt greit
		if (slug.length <= L.greenLength) out.push({ id: "slug", level: "green", text: `Adressen er kort og ryddig (${slug.length} tegn).` });
		else if (slug.length <= L.yellowLength) out.push({ id: "slug", level: "yellow", text: `Adressen er litt lang (${slug.length} tegn). Anbefalt: høyst 60 tegn.` });
		else out.push({ id: "slug", level: "red", text: `Adressen er for lang (${slug.length} tegn). Anbefalt: høyst 60 tegn.` });
	} else {
		const wordsOk = words >= L.greenWords[0] && words <= L.greenWords[1];
		if (wordsOk && slug.length <= L.greenLength)
			out.push({ id: "slug", level: "green", text: `Adressen er kort og beskrivende (${words} ord, ${slug.length} tegn).` });
		else if (slug.length <= L.yellowLength)
			out.push({
				id: "slug",
				level: "yellow",
				text: `Adressen har ${words} ord og ${slug.length} tegn. Anbefalt: 3–5 ord og høyst 60 tegn.`,
			});
		else out.push({ id: "slug", level: "red", text: `Adressen er for lang (${slug.length} tegn). Anbefalt: 3–5 ord og høyst 60 tegn.` });
	}
	if (opts.published && opts.savedSlug && opts.savedSlug !== slug) {
		out.push({
			id: "slug-301",
			level: "info",
			text: "Du endrer adressen på en publisert side. Når du lagrer, lages det automatisk en videresending (301) fra den gamle adressen, så gamle lenker virker fortsatt.",
		});
	}
	return out;
}

// ---------- Overskrifter ----------

export interface Heading {
	level: number;
	text: string;
}

export function headingChecks(headings: Heading[], seoTitle: string): Check[] {
	const out: Check[] = [];
	const h1 = headings.filter((h) => h.level === 1);
	if (h1.length === 0) out.push({ id: "h1", level: "red", text: "Siden mangler hovedoverskrift (H1)." });
	else if (h1.length > 1) out.push({ id: "h1", level: "red", text: `Siden har ${h1.length} hovedoverskrifter (H1). Bruk bare én.` });
	else if (seoTitle && normalize(h1[0].text) === normalize(seoTitle))
		out.push({ id: "h1", level: "yellow", text: "H1 er helt lik SEO-tittelen. Varier gjerne litt, så dekker siden flere søk." });
	else out.push({ id: "h1", level: "green", text: "Siden har én hovedoverskrift (H1)." });

	let prev = 0;
	const skips: string[] = [];
	for (const h of headings) {
		if (prev && h.level > prev + 1) skips.push(`H${prev} → H${h.level}${h.text ? ` («${short(h.text)}»)` : ""}`);
		prev = h.level;
	}
	if (skips.length)
		out.push({
			id: "h-skip",
			level: "red",
			text: `Overskriftene hopper over nivåer: ${skips.slice(0, 3).join(", ")}${skips.length > 3 ? ` og ${skips.length - 3} til` : ""}. Gå ett nivå ned om gangen (H1, H2, H3).`,
		});
	else if (headings.length > 1) out.push({ id: "h-skip", level: "green", text: "Overskriftene kommer i riktig rekkefølge." });
	return out;
}

const short = (s: string) => (s.length > 40 ? s.slice(0, 38).trimEnd() + "…" : s);

// ---------- Bilder ----------

export interface ImageRef {
	alt: string;
	where: string;
}

// Filnavn eller kamerakoder: «IMG_4647.jpg», «DSC6885», «skjermbilde-2024-01-03»
const FILENAME_LIKE = /(\.(jpe?g|png|webp|gif|avif|heic|svg)$)|(^(img|dsc|dscn|image|bilde|photo|foto|screenshot|skjermbilde)[-_ ]?\d+)|(^[\w-]*\d{4,}[\w-]*$)/i;

export function imageChecks(images: ImageRef[]): Check[] {
	if (!images.length) return [];
	const missing = images.filter((i) => !i.alt.trim());
	const weak = images.filter((i) => {
		const a = i.alt.trim();
		return a && (a.length < LIMITS.alt.min || FILENAME_LIKE.test(a) || /^bilde av\b/i.test(a) || a.length > LIMITS.alt.max);
	});
	const out: Check[] = [];
	if (missing.length)
		out.push({
			id: "alt-missing",
			level: "red",
			text: `${missing.length} av ${images.length} bilder mangler alt-tekst (${list(missing.map((i) => i.where))}).`,
		});
	if (weak.length)
		out.push({
			id: "alt-weak",
			level: "yellow",
			text: `${weak.length} alt-tekst${weak.length > 1 ? "er" : ""} kan bli bedre (${list(weak.map((i) => `${i.where}: «${short(i.alt)}»`))}). Beskriv hva bildet viser i 5–125 tegn, uten «bilde av» og filnavn.`,
		});
	if (!out.length) out.push({ id: "alt", level: "green", text: `Alle ${images.length} bilder har alt-tekst.` });
	return out;
}

const list = (items: string[]) => {
	const uniq = [...new Set(items)];
	return uniq.slice(0, 3).join("; ") + (uniq.length > 3 ? ` og ${uniq.length - 3} til` : "");
};

// ---------- Lenker ----------

export interface LinkRef {
	href: string;
	text: string;
}

const VAGUE = /^(klikk her|les mer|trykk her)[.!:]?$/i;

export function isInternal(href: string): boolean {
	if (href.startsWith("/") && !href.startsWith("//")) return true;
	try {
		return SITE.hosts.includes(new URL(href).hostname.toLowerCase());
	} catch {
		return false;
	}
}

export function linkChecks(links: LinkRef[]): Check[] {
	const out: Check[] = [];
	const internal = links.filter((l) => isInternal(l.href));
	if (!internal.length)
		out.push({ id: "links", level: "yellow", text: "Ingen interne lenker i teksten. Lenk gjerne til en relevant side, f.eks. en artikkel eller kontaktsiden." });
	else out.push({ id: "links", level: "green", text: `${internal.length} intern${internal.length > 1 ? "e" : ""} lenke${internal.length > 1 ? "r" : ""} i teksten.` });
	const vague = links.filter((l) => VAGUE.test(l.text.trim()));
	if (vague.length)
		out.push({
			id: "links-vague",
			level: "yellow",
			text: `${vague.length} lenke${vague.length > 1 ? "r" : ""} har teksten «${vague[0].text.trim()}». Skriv hva lenken går til, f.eks. «Les om etterbehandling».`,
		});
	return out;
}

// ---------- Innhold fra utkastet (portableText, seksjoner, bildefelt) ----------

type Obj = Record<string, any>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

const blockText = (b: Obj) => (Array.isArray(b.children) ? b.children.map((c: Obj) => c?.text ?? "").join("") : "");

/** Overskrifter i en portableText-liste (h1–h6) */
export function ptHeadings(blocks: unknown): Heading[] {
	if (!Array.isArray(blocks)) return [];
	return blocks
		.filter((b) => isObj(b) && b._type === "block" && /^h[1-6]$/.test(String(b.style)))
		.map((b) => ({ level: Number(String(b.style).slice(1)), text: blockText(b) }));
}

/** Lenker i alle portableText-lister i en verdi (også inne i seksjoner) */
export function collectLinks(value: unknown, out: LinkRef[] = []): LinkRef[] {
	if (Array.isArray(value)) value.forEach((v) => collectLinks(v, out));
	else if (isObj(value)) {
		if (value._type === "block" && Array.isArray(value.markDefs) && value.markDefs.length) {
			for (const def of value.markDefs) {
				if (!isObj(def) || typeof def.href !== "string") continue;
				const text = (value.children ?? [])
					.filter((c: Obj) => Array.isArray(c?.marks) && c.marks.includes(def._key))
					.map((c: Obj) => c.text ?? "")
					.join("");
				out.push({ href: def.href, text });
			}
		}
		for (const [k, v] of Object.entries(value)) if (k !== "markDefs") collectLinks(v, out);
	}
	return out;
}

/** Bilder i en verdi: bildefelt (med mimeType image/…) og bilder i portableText (_type image) */
export function collectImages(value: unknown, where: string, out: ImageRef[] = []): ImageRef[] {
	if (Array.isArray(value)) value.forEach((v) => collectImages(v, where, out));
	else if (isObj(value)) {
		const isImageField = typeof value.mimeType === "string" && value.mimeType.startsWith("image/") && (value.id || value.src);
		const isPtImage = value._type === "image" && (value.asset || value.url || value.src);
		if (isImageField || isPtImage) {
			out.push({ alt: typeof value.alt === "string" ? value.alt : "", where });
			return out;
		}
		for (const [k, v] of Object.entries(value)) if (k !== "asset" && k !== "meta") collectImages(v, where, out);
	}
	return out;
}

// ---------- Tekst fra utkastet (avsnitt, ord, lister) ----------

/** Antall ord i en tekst */
export const wordCount = (text: string) => (text.match(WORD) ?? []).length;

export interface Prose {
	/** Vanlige avsnitt (ikke overskrifter eller lister) */
	paragraphs: string[];
	/** Overskrifter i teksten (H2–H6) */
	subheadings: number;
	/** Punkter i lister */
	listItems: number;
}

/** Avsnitt, mellomtitler og listepunkter i en verdi (portableText, også inne i blokker som Seksjoner) */
export function collectProse(value: unknown, out: Prose = { paragraphs: [], subheadings: 0, listItems: 0 }): Prose {
	if (Array.isArray(value)) value.forEach((v) => collectProse(v, out));
	else if (isObj(value)) {
		if (value._type === "block" && Array.isArray(value.children)) {
			const text = blockText(value).trim();
			if (!text) return out;
			if (value.listItem) out.listItems++;
			else if (/^h[2-6]$/.test(String(value.style ?? ""))) out.subheadings++;
			else if (!/^h1$/.test(String(value.style ?? ""))) out.paragraphs.push(text);
			return out;
		}
		for (const [k, v] of Object.entries(value)) if (k !== "markDefs" && k !== "asset" && k !== "meta") collectProse(v, out);
	}
	return out;
}

// ---------- AI-synlighet (AIO) ----------
// Det AI-søk (ChatGPT, Perplexity, Google AI Overviews) trenger for å forstå og sitere siden: et kort svar øverst,
// spørsmål og svar, riktig schema-type, hvem som står bak og når den sist ble endret, konkrete fakta og en tekst som
// er lett å sitere. Felt som ikke finnes på samlingen ennå, gir info (teller ikke).

export const SHORT_ANSWER = { minGreen: 40, maxGreen: 60, minYellow: 20, maxYellow: 90 } as const;

export function shortAnswerChecks(text: string, hasField: boolean): Check[] {
	if (!hasField) return [{ id: "ai-short", level: "info", text: "Feltet Kort svar finnes ikke på denne samlingen ennå." }];
	const n = wordCount(text);
	const L = SHORT_ANSWER;
	if (!n) return [{ id: "ai-short", level: "red", text: `Kort svar er tomt. Skriv ${L.minGreen}–${L.maxGreen} ord om hva siden svarer på, med det viktigste først.` }];
	if (n >= L.minGreen && n <= L.maxGreen) return [{ id: "ai-short", level: "green", text: `Kort svar: ${n} ord. Passe lengde for AI-sammendrag.` }];
	if (n < L.minYellow) return [{ id: "ai-short", level: "red", text: `Kort svar har bare ${n} ord. Skriv ${L.minGreen}–${L.maxGreen} ord, så AI-søk har nok å sitere.` }];
	if (n > L.maxYellow) return [{ id: "ai-short", level: "red", text: `Kort svar har ${n} ord. Kort det ned til ${L.minGreen}–${L.maxGreen} ord.` }];
	return [{ id: "ai-short", level: "yellow", text: n < L.minGreen ? `Kort svar har ${n} ord. Litt mer (${L.minGreen}–${L.maxGreen} ord) gir AI-søk et bedre svar.` : `Kort svar har ${n} ord. ${L.minGreen}–${L.maxGreen} ord er nok.` }];
}

export interface FaqRow {
	question: string;
	answer: string;
}

/** Spørsmål og svar: feltet FAQ, pluss spørsmål som allerede står på siden (FAQ-siden sine Spørsmål og svar-blokker) */
export function faqChecks(rows: FaqRow[], onPage: number, hasField: boolean): Check[] {
	if (!hasField && !onPage) return [{ id: "ai-faq", level: "info", text: "Feltet Spørsmål og svar finnes ikke på denne samlingen ennå." }];
	// Tomme rader (spørsmål eller svar mangler) telles ikke og vises ikke på siden
	const complete = rows.filter((r) => r.question.trim() && r.answer.trim()).length;
	const total = complete + onPage;
	if (total >= 2) return [{ id: "ai-faq", level: "green", text: `${total} spørsmål med svar. Blir FAQPage for Google og AI-søk.` }];
	if (total === 1) return [{ id: "ai-faq", level: "yellow", text: "1 spørsmål med svar. 2–5 vanlige spørsmål gir AI-søk mer å svare med." }];
	return [{ id: "ai-faq", level: "red", text: "Ingen spørsmål og svar. Legg til 2–5 spørsmål kundene ofte stiller, med korte svar." }];
}

/** Typen som foreslås for en samling: den første i listen (FAQPage foreslås aldri, den krever spørsmål og svar) */
const schemaSuggestion = (collection: string) => SITE.schemaTypes[collection]?.find((t) => t !== "FAQPage") ?? "WebPage";

export function schemaTypeChecks(type: string, collection: string, faqCount: number, hasField: boolean): Check[] {
	if (!hasField) return [{ id: "ai-schema", level: "info", text: "Feltet Schema-type finnes ikke på denne samlingen ennå." }];
	const t = type.trim();
	if (!t) {
		if (collection === SITE.articles) return [{ id: "ai-schema", level: "green", text: "Artikkelen får BlogPosting automatisk." }];
		return [{ id: "ai-schema", level: "yellow", text: `Ingen schema-type valgt. Velg ${schemaSuggestion(collection)}, så forstår Google og AI-søk hva siden er.` }];
	}
	if (t === "FAQPage" && !faqCount) return [{ id: "ai-schema", level: "red", text: "Schema-type er FAQPage, men siden har ingen spørsmål og svar." }];
	const types = SITE.schemaTypes[collection];
	if (types?.length && !types.includes(t))
		return [{ id: "ai-schema", level: "yellow", text: `Schema-type ${t} passer dårlig her. Vanlig er ${schemaSuggestion(collection)}.` }];
	return [{ id: "ai-schema", level: "green", text: `Schema-type: ${t}.` }];
}

export interface AuthorDateInput {
	collection: string;
	author: string;
	hasAuthorField: boolean;
	/** Navnene i personsamlingen (fullt navn og kortnavn) for å se om forfatteren har en egen side */
	peopleNames: string[];
	updatedAt?: string | null;
	now?: Date;
}

const DAY = 24 * 60 * 60 * 1000;
const osloDate = (d: Date) => new Intl.DateTimeFormat("nb-NO", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Oslo" }).format(d);

export function authorDateChecks(a: AuthorDateInput): Check[] {
	const out: Check[] = [];
	if (SITE.people && a.collection === SITE.people) out.push({ id: "ai-author", level: "green", text: "Siden handler om personen selv (Person)." });
	else if (!a.hasAuthorField) out.push({ id: "ai-author", level: "info", text: "Feltet Forfatter finnes ikke på denne samlingen ennå." });
	else if (!a.author.trim())
		out.push({
			id: "ai-author",
			level: "yellow",
			text: `Ingen forfatter. Teksten står da på ${SITE.brand || "nettstedet"}. Navnet på personen som skrev den, gir mer tillit hos AI-søk.`,
		});
	else {
		const key = normalize(a.author);
		const known = a.peopleNames.some((n) => normalize(n) === key);
		out.push({
			id: "ai-author",
			level: "green",
			text: known ? `Forfatter: ${a.author.trim()}, som har en egen side.` : `Forfatter: ${a.author.trim()}.`,
		});
	}
	const d = a.updatedAt ? new Date(a.updatedAt) : null;
	if (!d || Number.isNaN(d.getTime())) out.push({ id: "ai-date", level: "info", text: "Fant ikke når siden sist ble endret." });
	else {
		const age = ((a.now ?? new Date()).getTime() - d.getTime()) / DAY;
		out.push(
			age > 365
				? { id: "ai-date", level: "yellow", text: `Sist oppdatert ${osloDate(d)}, for over et år siden. Se over at innholdet fortsatt stemmer.` }
				: { id: "ai-date", level: "green", text: `Sist oppdatert ${osloDate(d)} (dateModified).` },
		);
	}
	return out;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Står navnet som eget ord (ikke inne i et annet ord) i teksten? */
const hasName = (lower: string, name: string) =>
	name.length >= 3 && new RegExp(`(^|[^\\p{L}])${escapeRe(name.toLowerCase())}($|[^\\p{L}])`, "u").test(lower);

/** Konkrete fakta AI-søk kan sitere: tall (pris, tid, størrelse, år), steder, navnet på virksomheten og personnavn */
export function factChecks(text: string, peopleNames: string[]): Check[] {
	const words = wordCount(text);
	if (words < 20) return [{ id: "ai-facts", level: "info", text: "For lite tekst til å se etter fakta ennå." }];
	const found: string[] = [];
	const lower = text.toLowerCase();
	const numbers = new Set((text.match(/\d+(?:[.,:]\d+)?/g) ?? []).map((n) => n.replace(",", ".")));
	if (numbers.size) found.push(numbers.size === 1 ? "1 tall" : `${Math.min(numbers.size, 9)}${numbers.size > 9 ? "+" : ""} tall`);
	const place = SITE.places.some((p) => hasName(lower, p));
	if (place) found.push("sted");
	const brand = !!SITE.brand && hasName(lower, SITE.brand);
	if (brand) found.push("navnet");
	const people = peopleNames.some((n) => hasName(lower, n));
	if (people) found.push("personnavn");
	// Tall teller opp til tre fakta, de andre ett hver
	const facts = Math.min(numbers.size, 3) + (place ? 1 : 0) + (brand ? 1 : 0) + (people ? 1 : 0);
	if (facts >= 3) return [{ id: "ai-facts", level: "green", text: `Konkrete fakta i teksten (${found.join(", ")}).` }];
	if (facts >= 1)
		return [{ id: "ai-facts", level: "yellow", text: `Få konkrete fakta (${found.join(", ")}). Tall som pris, tid eller størrelse, og navn og sted, gjør teksten lettere å sitere.` }];
	return [{ id: "ai-facts", level: "red", text: "Ingen konkrete fakta. Skriv gjerne tall (pris, tid, størrelse), navn og sted." }];
}

export const PROSE = { longParagraph: 150, wordsWithoutHeading: 300, minWords: 150 } as const;

/** Struktur som er lett å sitere: korte avsnitt, mellomtitler, lister eller spørsmål og svar */
export function structureChecks(p: Prose, extraBlocks: number): Check[] {
	const words = p.paragraphs.reduce((n, t) => n + wordCount(t), 0);
	if (words < PROSE.minWords && !extraBlocks)
		return [{ id: "ai-structure", level: "info", text: `Kort tekst (${words} ord): strukturen vurderes når teksten er lengre.` }];
	const out: Check[] = [];
	const long = p.paragraphs.filter((t) => wordCount(t) > PROSE.longParagraph).length;
	out.push(
		long
			? { id: "ai-paragraphs", level: "yellow", text: `${long} avsnitt er over ${PROSE.longParagraph} ord. Del dem opp, så er de lettere å sitere.` }
			: { id: "ai-paragraphs", level: "green", text: "Avsnittene er korte nok til å siteres." },
	);
	const parts = p.subheadings + (p.listItems ? 1 : 0) + extraBlocks;
	if (words > PROSE.wordsWithoutHeading && !p.subheadings && !extraBlocks)
		out.push({ id: "ai-sections", level: "yellow", text: `${words} ord uten mellomtitler. Mellomtitler (H2) som spørsmål gjør det lett for AI å finne svaret.` });
	else if (parts) out.push({ id: "ai-sections", level: "green", text: "Teksten er delt opp med mellomtitler, lister eller spørsmål." });
	return out;
}

export function metaOgChecks(description: string, image: "own" | "fallback" | "default" | "none"): Check[] {
	const hasDesc = !!description.trim();
	const hasImage = image === "own" || image === "fallback";
	if (hasDesc && hasImage) return [{ id: "ai-meta", level: "green", text: "Metabeskrivelse og delingsbilde er på plass." }];
	if (hasDesc || hasImage)
		return [{ id: "ai-meta", level: "yellow", text: hasDesc ? "Metabeskrivelse er på plass, men siden har ikke eget delingsbilde." : "Delingsbilde er på plass, men metabeskrivelsen er tom." }];
	return [{ id: "ai-meta", level: "red", text: "Både metabeskrivelse og eget delingsbilde mangler." }];
}

export function internalLinkChecks(links: LinkRef[]): Check[] {
	const n = links.filter((l) => isInternal(l.href)).length;
	return n
		? [{ id: "ai-links", level: "green", text: `${n} intern${n > 1 ? "e" : ""} lenke${n > 1 ? "r" : ""}, så AI-søk finner sidene som hører sammen.` }]
		: [{ id: "ai-links", level: "yellow", text: "Ingen interne lenker. Lenk til en relevant side, f.eks. priser, FAQ eller kontakt, så henger sidene sammen." }];
}

// ---------- Delingsbilde (og:image), vises for seg og teller ikke i scorene ----------

export interface OgImage {
	source: "own" | "fallback" | "default" | "none";
	width?: number;
	height?: number;
	mimeType?: string;
	size?: number;
	/** Hvor bildet kommer fra, f.eks. «Hovedbilde» */
	label?: string;
}

export function ogImageChecks(img: OgImage): Check[] {
	if (img.source === "none") return [{ id: "og", level: "red", text: "Ingen delingsbilde. Facebook, Slack og AI-søk viser da ikke noe bilde." }];
	if (img.source === "default")
		return [{ id: "og", level: "yellow", text: "Bruker standardbildet for nettstedet. Et eget bilde på 1200 × 630 px passer bedre når siden deles." }];
	const from = img.label ? ` (${img.label})` : "";
	if (!img.width || !img.height) return [{ id: "og", level: "info", text: `Delingsbilde er satt${from}. Størrelsen kunne ikke leses.` }];
	const notes: string[] = [];
	const ratio = img.width / img.height;
	if (img.width < 1200) notes.push(`${img.width} px bredt (anbefalt 1200 px)`);
	if (ratio < 1.6 || ratio > 2.2) notes.push(`formatet er ${img.width} × ${img.height} (anbefalt 1200 × 630, liggende)`);
	if (img.size && img.size > 1024 * 1024) notes.push(`${(img.size / 1024 / 1024).toFixed(1).replace(".", ",")} MB (anbefalt under 1 MB)`);
	if (img.mimeType && !/jpe?g|webp/i.test(img.mimeType)) notes.push(`${img.mimeType.replace("image/", "").toUpperCase()} (JPG eller WebP anbefales)`);
	if (notes.length) return [{ id: "og", level: "yellow", text: `Delingsbildet${from}: ${notes.join(", ")}.` }];
	return [{ id: "og", level: "green", text: `Delingsbildet${from} er ${img.width} × ${img.height} px.` }];
}

// ---------- Indekseringsvakt ----------

/** Maks score når vakten slår til */
export const INDEX_GUARD_CAP = 20;

export interface IndexGuard {
	blocked: boolean;
	reasons: string[];
}

export function indexGuard(opts: { published: boolean; noIndex: boolean; canonical: string }): IndexGuard {
	const reasons: string[] = [];
	if (!opts.published) return { blocked: false, reasons };
	if (opts.noIndex) reasons.push("«Skjul for søkemotorer» er slått på, så Google og AI-søk viser ikke siden.");
	const c = opts.canonical.trim();
	if (c) {
		// Kanonisk URL kan peke til nettstedets egne domener uten å flytte siden bort
		let host = "";
		try {
			host = new URL(c, `https://${SITE.hosts[0] || "localhost"}`).hostname.toLowerCase();
		} catch {
			host = "?";
		}
		if (!SITE.hosts.includes(host))
			reasons.push(`Kanonisk URL peker til ${host === "?" ? "en ugyldig adresse" : host}, så Google regner en annen side som originalen.`);
	}
	return { blocked: reasons.length > 0, reasons };
}

// ---------- Scorene (0–100, veiledende) ----------

/** Vekter for SEO-scoren. Summerer til 100 når alle gruppene kjører. Delingsbildet er utenfor. */
export const SEO_WEIGHTS = {
	title: 20,
	description: 20,
	keyword: 15,
	slug: 10,
	headings: 10,
	images: 10,
	duplicates: 10,
	links: 5,
} as const;

/** Vekter for AI-synlighet. Summerer til 100 når alle gruppene kjører. */
export const AI_WEIGHTS = {
	shortAnswer: 25,
	faq: 15,
	schemaType: 15,
	authorDate: 15,
	facts: 10,
	structure: 10,
	metaOg: 5,
	internalLinks: 5,
} as const;

/** Bakoverkompatibelt navn (SEO-scoren) */
export const SCORE_WEIGHTS = SEO_WEIGHTS;

export type ScoreGroupId = keyof typeof SEO_WEIGHTS | keyof typeof AI_WEIGHTS;

export interface ScoreGroupInput {
	id: ScoreGroupId;
	/** Sjekkene i gruppen. Info-nivå utelates. Tom liste (eller bare info) = gruppen kjøres ikke. */
	checks?: readonly Check[];
	/** For SEO-tittel og metabeskrivelse, som graderes for seg. */
	level?: Level;
}

export interface SeoScore {
	/** Heltallet 0–100 som vises i ringen. */
	score: number;
	level: "green" | "yellow" | "red";
	/** Antall grupper som inngikk (etter at de som ikke kunne kjøres, er utelatt). */
	used: number;
	/** Scoren før indekseringsvakten (lik score når vakten ikke slår til) */
	uncapped?: number;
}

const POINTS: Record<Level, number | null> = { green: 1, yellow: 0.5, red: 0, info: null };

function groupPoints(g: ScoreGroupInput): number | null {
	if (g.level !== undefined) return POINTS[g.level];
	const scored = (g.checks ?? []).map((c) => POINTS[c.level]).filter((p): p is number => p !== null);
	if (!scored.length) return null;
	return scored.reduce((a, b) => a + b, 0) / scored.length;
}

export function scoreLevel(score: number): "green" | "yellow" | "red" {
	if (score < 50) return "red";
	if (score < 80) return "yellow";
	return "green";
}

/** Vektet score: grønn = full uttelling, gul = halv, rød = 0; grupper som ikke kjører, utelates og vektene fordeles på nytt */
export function scoreGroups(groups: readonly ScoreGroupInput[], weights: Record<string, number>): SeoScore {
	let weightSum = 0;
	let pointSum = 0;
	let used = 0;
	for (const g of groups) {
		const pts = groupPoints(g);
		const w = weights[g.id];
		if (pts === null || !w) continue;
		weightSum += w;
		pointSum += w * pts;
		used++;
	}
	if (!weightSum) return { score: 0, level: "red", used: 0 };
	const score = Math.round((pointSum / weightSum) * 100);
	return { score, level: scoreLevel(score), used };
}

export const scoreSeo = (groups: readonly ScoreGroupInput[]) => scoreGroups(groups, SEO_WEIGHTS);
export const scoreAi = (groups: readonly ScoreGroupInput[]) => scoreGroups(groups, AI_WEIGHTS);

/** Indekseringsvakten: en publisert side med noindex eller kanonisk URL til et annet domene får høyst 20 */
export function capScore(s: SeoScore, guard: IndexGuard): SeoScore {
	if (!guard.blocked || s.score <= INDEX_GUARD_CAP) return { ...s, uncapped: s.score };
	return { score: INDEX_GUARD_CAP, level: scoreLevel(INDEX_GUARD_CAP), used: s.used, uncapped: s.score };
}
