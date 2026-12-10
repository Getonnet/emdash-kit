// SEO- og AI-feltene fra admin (Kort svar, Spørsmål og svar, Schema-type, Forfatter): lest fra oppføringen og gjort om
// til schema.org JSON-LD for Google og AI-søk. Alt er valgfritt: tomme felt gir ingen JSON-LD og ingenting på siden.
// Brukes i prosjektets maler: import { readAio, faqPageJsonLd, pageJsonLd, jsonLdHtml } from "@getonnet/emdash-kit/seo".
// Feltene legges til med knappen i SEO-sjekken i admin (se README, «SEO-sjekk i editoren»).
// Fra Attitude Tattoo Studio (src/lib/aio.ts, Tor), flyttet til kit-en i 1.8.0.
// Nettstedets navn bak tittelen (titleWithName, nameInTitle) ligger i title.ts og eksporteres herfra også.

export { NAME_FIELDS, nameInTitle, titleWithName, type TitleOptions } from "./title";

export interface FaqItem {
	question: string;
	answer: string;
}
export interface Aio {
	/** Kort svar (40–60 ord), tomt hvis ikke satt */
	shortAnswer: string;
	/** Spørsmål og svar med både spørsmål og svar utfylt */
	faq: FaqItem[];
	/** Valgt schema-type, tomt hvis ikke satt */
	schemaType: string;
	/** Forfatter, tomt hvis ikke satt */
	author: string;
	/** Sist endret (EmDash sin updatedAt) */
	updatedAt?: Date;
}

const clean = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();

/** Feltene fra en EmDash-oppføring (entry.data) */
export function readAio(data: any): Aio {
	const d = data ?? {};
	const faq = (Array.isArray(d.faq) ? d.faq : [])
		.map((row: any) => ({ question: clean(row?.sporsmal), answer: clean(row?.svar) }))
		.filter((row: FaqItem) => row.question && row.answer);
	const updated = d.updatedAt ? new Date(d.updatedAt) : undefined;
	return {
		shortAnswer: clean(d.kort_svar),
		faq,
		schemaType: clean(d.schema_type),
		author: clean(d.forfatter),
		updatedAt: updated && !Number.isNaN(updated.getTime()) ? updated : undefined,
	};
}

/** JSON i <script type="application/ld+json"> (uten </script> i teksten) */
export const jsonLdHtml = (graph: unknown) => JSON.stringify(graph).replace(/</g, "\\u003c");

export const faqPageJsonLd = (items: FaqItem[], url?: string) =>
	items.length
		? {
				"@context": "https://schema.org",
				"@type": "FAQPage",
				...(url ? { "@id": `${url}#faq`, url } : {}),
				mainEntity: items.map((item) => ({
					"@type": "Question",
					name: item.question,
					acceptedAnswer: { "@type": "Answer", text: item.answer },
				})),
			}
		: null;

export interface AuthorProfile {
	name: string;
	/** Kortnavn som også gjelder (f.eks. fornavnet) */
	shortName?: string;
	/** Adressen til personens side, f.eks. "/artister/carina/" */
	path: string;
	/** Profiler andre steder (Instagram, LinkedIn …) */
	sameAs?: string[];
}
/** Forfatteren som Person: lenket til personens side (og sameAs) når navnet er en av personene på nettstedet */
export function authorPerson(name: string, people: AuthorProfile[], site: URL | string) {
	if (!name) return undefined;
	const key = name.toLowerCase();
	const person = people.find((a) => a.name.toLowerCase() === key || (a.shortName ?? "").toLowerCase() === key);
	if (!person) return { "@type": "Person", name };
	const url = new URL(person.path, site).href;
	return {
		"@type": "Person",
		"@id": `${url}#person`,
		name: person.name,
		url,
		...(person.sameAs?.length ? { sameAs: person.sameAs } : {}),
	};
}

export interface PageSchema {
	type: string;
	url: string;
	name: string;
	description?: string;
	image?: string;
	lang: string;
	origin: string;
	dateModified?: Date;
	datePublished?: Date;
	author?: Record<string, unknown>;
	/** Området tjenesten gjelder (Service), f.eks. "Oslo" */
	areaServed?: string;
	/** Ekstra egenskaper for typen (f.eks. jobTitle og sameAs for Person) */
	extra?: Record<string, unknown>;
}

/** Typene som beskriver selve siden. Andre typer (TattooParlor, Restaurant, LocalBusiness …) er virksomheten. */
const PAGE_TYPES = ["WebPage", "AboutPage", "ContactPage", "CollectionPage", "FAQPage", "Person", "Service", "Article", "BlogPosting", "NewsArticle"];

/**
 * Den valgte schema-typen for siden (WebPage, Service, Person …). FAQPage lages for seg av faqPageJsonLd.
 * Organisasjonen er `${origin}/#organization` og nettstedet `${origin}/#website` (samme @id som forsiden bør bruke).
 * En virksomhetstype (f.eks. TattooParlor) blir en WebPage om virksomheten, så Google ikke får to ulike oppføringer.
 */
export function pageJsonLd(p: PageSchema) {
	if (!p.type || p.type === "FAQPage") return null;
	const org = { "@id": `${p.origin}/#organization` };
	const common = {
		"@context": "https://schema.org",
		"@type": p.type,
		"@id": `${p.url}#${p.type.toLowerCase()}`,
		url: p.url,
		name: p.name,
		...(p.description ? { description: p.description } : {}),
		...(p.image ? { image: p.image } : {}),
		inLanguage: p.lang === "en" ? "en" : "nb",
	};
	const dates = {
		...(p.datePublished ? { datePublished: p.datePublished.toISOString() } : {}),
		...(p.dateModified ? { dateModified: p.dateModified.toISOString() } : {}),
	};
	if (!PAGE_TYPES.includes(p.type))
		return { ...common, "@type": "WebPage", "@id": `${p.url}#webpage`, about: { "@type": p.type, ...org }, ...dates, isPartOf: { "@id": `${p.origin}/#website` }, ...p.extra };
	switch (p.type) {
		case "Person":
			return { ...common, worksFor: org, ...p.extra };
		case "Service":
			return { ...common, serviceType: p.name, provider: org, ...(p.areaServed ? { areaServed: p.areaServed } : {}), ...p.extra };
		case "NewsArticle":
		case "Article":
		case "BlogPosting":
			return { ...common, headline: p.name, ...dates, ...(p.author ? { author: p.author } : {}), publisher: org, ...p.extra };
		default:
			return { ...common, ...dates, ...(p.author ? { author: p.author } : {}), isPartOf: { "@id": `${p.origin}/#website` }, ...p.extra };
	}
}
