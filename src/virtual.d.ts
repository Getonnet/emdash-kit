// Den virtuelle modulen som defineKit (index.mjs) lager av prosjektets oppsett
declare module "virtual:emdash-kit/config" {
	export const config: unknown;
	export const hooks: Record<string, unknown>;
}

// SEO-sjekken i editoren (src/seo/admin.tsx): oppsettet fra defineKit({ seo }) og prosjektets seo.hooks
declare module "virtual:emdash-kit/seo" {
	export const seo: {
		collections: Record<string, { schemaTypes: string[]; author: boolean; nameInTitle: boolean; titleSeparator: string }>;
		/** Adressen foran sluggen per samling, f.eks. { artikler: "/artikler/", sider: "/" } */
		paths: Record<string, string>;
		/** Navnet på én oppføring per samling (Side, Artikkel …) */
		labels: Record<string, string>;
		/** Navnet på samlingen (Sider, Artikler …) */
		plurals: Record<string, string>;
		articles: string;
		people: { collection: string; shortField: string } | null;
		domain: string;
		hosts: string[];
		places: string[];
		brand: string;
		/** Navnet bak tittelen (seo.siteName, standard brand.name) */
		siteName: string;
		icon: string;
		defaultLocale: string;
		callToAction: string;
	};
	export const hooks: Record<string, unknown>;
}
