// Nettstedets navn bak tittelen (fanetittelen <title>, og det Google viser), med et valg per side i admin.
// Hver samling har en standard (defineKit({ seo: { collections: { artikler: { nameInTitle: false } } } }), standard på),
// og et avkrysningsfelt som går mot standarden, så en tom boks alltid betyr standarden:
//   standard på:  «Uten «Navn» bak tittelen»  (tittel_uten_navn)
//   standard av:  «Med «Navn» bak tittelen»   (tittel_med_navn)
// Feltet legges til med knappen «Legg til feltene» i SEO-sjekken. Brukes både av panelet i admin og i prosjektets maler:
//   import { titleWithName } from "@getonnet/emdash-kit/seo";
//   <title>{titleWithName(seoTitle || entry.data.title, entry.data, { name: "Kunde AS", defaultOn: true })}</title>
// Fra 1.12.0 (Marius, Attitude: SEO-tittelen på artikler uten studioets navn bak).

export const NAME_FIELDS = { remove: "tittel_uten_navn", add: "tittel_med_navn" } as const;

const on = (v: unknown) => v === true || v === 1 || v === "1" || v === "true";

/** Skal navnet stå bak tittelen på denne oppføringen? `data` er entry.data (eller feltene i editoren). */
export function nameInTitle(data: unknown, defaultOn = true): boolean {
	const d = (data ?? {}) as Record<string, unknown>;
	return defaultOn ? !on(d[NAME_FIELDS.remove]) : on(d[NAME_FIELDS.add]);
}

export interface TitleOptions {
	/** Nettstedets navn, f.eks. "Kunde AS" */
	name: string;
	/** Standarden for samlingen når boksen ikke er krysset av (standard: true) */
	defaultOn?: boolean;
	/** Skillet før navnet (standard: " | ") */
	separator?: string;
}

/**
 * Fanetittelen: tittelen, med navnet bak hvis oppføringen skal ha det og navnet ikke står der allerede.
 * Tom tittel gir bare navnet.
 */
export function titleWithName(title: string | null | undefined, data: unknown, opts: TitleOptions): string {
	const t = String(title ?? "").replace(/\s+/g, " ").trim();
	const name = opts.name.trim();
	if (!t) return name;
	if (!name || !nameInTitle(data, opts.defaultOn ?? true) || t.toLowerCase().includes(name.toLowerCase())) return t;
	return t + (opts.separator ?? " | ") + name;
}
