# @getonnet/emdash-kit

Felles EmDash-oppsett for GetOnNet-prosjekter. Samme kontrollpanel og admin som AESTO og Trening For Deg, men som
én pakke: hvert prosjekt setter bare sine egne farger, navn og samlinger, og får forbedringer automatisk.

Brukes av: [getonnet-emdash](https://github.com/Getonnet/getonnet-emdash), [attitude-tattoo](https://github.com/Getonnet/attitude-tattoo) (mørk modus, ekstra samling, e-post med logo), [borsball-landing](https://github.com/Getonnet/borsball-landing), [magicofnorway-forside](https://github.com/Getonnet/magicofnorway-forside), [trening-for-deg](https://github.com/Getonnet/trening-for-deg) (booking som egen side i admin) [9866-mitek-emdash](https://github.com/Getonnet/9866-mitek-emdash) (SEO-sjekk med egne hooks for blokkbaserte sider) og [9851-elektrotema](https://github.com/Getonnet/9851-elektrotema) (kit-en i `web/`).

**Kom i gang:** [How-to (PDF, 7 sider)](docs/emdash-kit-how-to.pdf) – ferdige prompter (også for å gjøre et statisk nettsted om til EmDash), hva hvert nettsted setter selv (farger, logo, skrift, egne tilpasninger), sjekkliste, do's and don'ts og skjermbilder. Kilden ligger i `docs/how-to-kilde/`.

## Hva kit-en gir

- **Kontrollpanel** på `/admin`: hilsen, snarveier etter rollen, besøksgraf med periodevelger, mest besøkte side,
  artiklene med besøk og status, og en veiledning. Norsk og engelsk.
- **Roller og tilganger** på `/admin/tilganger`: superadmin, administrator, innholdsansvarlig, innholdsmedarbeider og
  lesetilgang, hvilke faner hver rolle ser, og «se som» en annen rolle.
- **EmDash-admin i prosjektets farger og skrift**: alltid lys (eller mørk, `brand.mode`) modus, ingen toppbar, brukeren med Logg ut nederst, Vibe
  Editor og Tilganger i menyen, skjulte menypunkter, navnet EmDash byttet med prosjektets, og riktig logo også i
  sammenslått meny.
- **Norsk admin**: rundt 2500 oversettelser (EmDash 1.5), norsk som standard (kan byttes under Innstillinger → Språk).
- **Innlogging med e-post og passord** i stedet for passnøkkel: innloggingen, invitasjoner («Godta invitasjon» med navn
  og passord) og Innstillinger → Sikkerhet (lag eller bytt passord). Passnøkler er skjult. Brukere uten passord må lage
  et før de kommer videre i admin. Glemt passordet: «Glemt passordet?» sender en innloggingslenke på e-post, og
  passordet byttes under Innstillinger → Sikkerhet. Passordene lagres som PBKDF2-SHA256 i `<prefix>_passwords`;
  5 feil forsøk per e-post (30 per IP) på 15 minutter stenger innloggingen i 15 minutter. «Sist innlogget» under
  Brukere viser innloggingene med passord. En administrator kan sende «Send gjenopprettingslenke» under Brukere.
  Invitasjoner som ikke er godtatt ennå, står under «Ventende invitasjoner» på Brukere, med «Send på nytt» og «Trekk tilbake».
  Brukere med e-post på `@getonnet.no` eller `@getonnet.agency` får GetOnNet-logoen som profilbilde.
- **Utvidelser** (bare superadmin): installerte plugins med versjon, også kit-ens egne («emdash-kit · …» viser
  kit-versjonen), i menyen etter Tilganger.
- **Automatisk utlogging ved midnatt** (norsk tid), med bryter under Innstillinger → Sikkerhet.
- **Bryter for automatisk oppdatering** under Innstillinger → Sikkerhet: slår av den daglige oppdateringen kl. 09.00.
- **«Kommer snart»** under Innstillinger → Generelt: en bryter som viser en side med logoen, en overskrift og en
  undertekst (begge kan endres) til besøkende som ikke er logget inn. Innloggede ser nettstedet, og kontrollpanelet
  viser at den er på. 503 med `Retry-After`, så søkemotorene venter. `?kommer-snart` viser siden for innloggede.
- **E-post** (invitasjoner, innloggingslenker) i prosjektets profil, alltid på norsk, via Cloudflare Email Sending.
- **E-postlogg** (bare superadmin) på `/admin/epostlogg`: hver e-post nettstedet sender (EmDash sine og skjemaene),
  med tid, type, mottaker, emne og om den ble sendt eller feilet (med feilmeldingen fra Cloudflare). Filter for de som
  feilet. Selve teksten og vedlegg lagres ikke; radene slettes etter 90 dager (`<prefix>_email_log` i D1). Prosjektets
  egne e-poster sendes med `sendEmail` for å komme med i loggen, se «E-post fra prosjektet» under.
- **Innlogging med e-postlenke**: knapper til Gmail, Outlook og iCloud Mail, riktig tjeneste først.
- **Besøksteller** uten cookies (roboter, skript og innloggede teller ikke).
- **Søk i Google** på kontrollpanelet: visninger, klikk og snittposisjon fra Google Search Console (når tjenestekontoen er satt opp, se under).
- **Sikkerhet**: HSTS, hoveddomene (`NETTSTED` → 301 fra andre adresser), hurtigbuffer for bilder fra mediebiblioteket.
- **Bildekomprimering ved opplasting**: bilder krympes i nettleseren før de lastes opp (lengste side høyst 2560 px,
  JPEG forblir JPEG, PNG/WebP blir WebP, EXIF og GPS fjernes). Virker uten Cloudflare Images. `images`
- **Sporing og egne skript** (Google Tag Manager, Analytics, Meta Pixel o.l.): tre felt under Innstillinger → SEO
  i EmDash (i `<head>`, rett etter `<body>`, før `</body>`), bare for administratorer. `scripts`
- **SEO**: EmDash sine egne SEO-innstillinger (Innstillinger → SEO: tittelskille, standard delingsbilde, robots.txt,
  Google/Bing-verifisering) er synlige. SEO-feltene per side kommer fra samlingene (`"supports": [..., "seo"]`) og
  sidemalene (`getSeoMeta` og `<EmDashHead>`), se under.
- **SEO-sjekk i editoren**: et panel i sidefeltet når man redigerer en side eller artikkel, med SEO-score og
  AI-synlighet, forhåndsvisning i Google (PC og mobil), fokusord, overskrifter, bilder, lenker, like titler, kort svar,
  FAQ, schema-type og forfatter. Administratorer kan legge til feltene med én knapp. På som standard (fra 1.13.0). `seo`
- **Vibe Editor** følger med (installeres sammen med kit-en) og er koblet inn. Vises også for dem som logger inn via `/admin`.

Det som er spesielt for nettstedet (sidene, malene, artikkelsidene, 404-siden osv.) ligger i prosjektet.

## Ta i bruk i et prosjekt

```sh
pnpm add "github:Getonnet/emdash-kit#semver:^1.0.0"
```

`astro.config.mjs`:

```js
import { defineKit } from "@getonnet/emdash-kit";

const kit = defineKit({
	brand: {
		name: "Kunde",
		logo: "/assets/img/logo.svg", // bredt ordmerke (meny, innlogging)
		icon: "/assets/img/ikon.svg", // kvadratisk ikon (sammenslått meny, dialoger)
		favicon: "/favicon.ico",
		tagline: { nb: "Kort undertittel", en: "Short tagline" },
		fontsCss: "/assets/css/admin-fonts.css", // @font-face for skriftene under
		font: "Figtree",
		headingFont: "Bricolage Grotesque",
		colors: { accent: "#EB5757", accentInk: "#C93838", wash: "#FFF4F4", ink: "#232323", paper: "#F1F0EE" /* … */ },
	},
	prefix: "kunde", // D1-tabeller kunde_settings, kunde_visits, kunde_user_roles; cookies kunde-*
	email: { from: { email: "cms@getonnet.cloud", name: "Kunde" }, company: "Kunde AS · Adresse · Telefon", wordmark: "KUNDE" },
	collections: {
		articles: { slug: "artikler", urlBase: "/artikler/", nb: { plural: "Artikler", singular: "Artikkel" }, en: { plural: "Articles", singular: "Article" } },
		pages: { slug: "sider", nb: { plural: "Sider", singular: "Side" }, en: { plural: "Pages", singular: "Page" } },
	},
	hooks: "./src/emdash-kit.ts", // valgfritt
	translations: "./translations/emdash-nb.json", // valgfritt: egne/overstyrte oversettelser
	extraHiddenAdminPaths: ["/settings/email"], // valgfritt: skjul flere EmDash-sider (i tillegg til standardlisten)
	vibeEditor: true, // false: uten Vibe Editor (følger med kit-en fra 1.5.0)
	// Fra 1.7.0, valgfrie: egne sider i admin (se «Egne sider i admin» under), og egne tekster på kontrollpanelet
	// adminPages: [{ tab: "booking", path: "/admin/booking", icon: "calendar", nb: "Booking", en: "Booking", roles: ["admin", "innholdsansvarlig"] }],
	// dashboardTexts: { nb: { writeNew: "Skriv en nyhet", guide: ["Klikk <b>Skriv en nyhet</b>.", "…", "Klikk <b>Publiser</b>{draft}."] }, en: { … } },
	// Fra 1.3.0, valgfrie (standardverdiene vises):
	images: { maxSize: 2560, quality: 0.82 }, // false: ingen komprimering ved opplasting
	scripts: true, // false: ingen felt for egne skript under Innstillinger → SEO
	// SEO-sjekk i editoren, på som standard fra 1.13.0 (se «SEO-sjekk i editoren» under). Sett domene og steder:
	seo: { domain: "kunde.no", places: ["Oslo", "Norge"], callToAction: "Bestill time i dag" },
	// Fra 1.2.0, alle valgfrie:
	// brand.mode: "dark", brand.headingWeight: 600
	// collections.extra: [{ slug: "artister", tab: "artister", urlBase: "/artist/", icon: "user", nb: {…}, en: {…} }]
	// contentLocale: "nb" (innhold med oversettelser)
	// email.logo: { src: "/logo.png", width: 150, height: 51 }, email.links: { "22 20 13 13": "tel:+4722201313" }
});

export default defineConfig({
	// …
	integrations: [react(), emdash({ database, storage, ...kit.emdash }), kit.integration],
});
```

Alle farger (med standardverdier) står i `index.mjs` under `DEFAULTS.brand.colors`. Alt annet enn `prefix` og
`collections` har standardverdier: uten `logo` vises navnet som tekst, uten `icon` brukes logoen, uten `email.from`
sendes e-post slik EmDash gjør selv. Mangler `hooks`-filen, stopper byggingen med en tydelig feilmelding. Prosjektet trenger ikke egen
`src/middleware.ts`, `/admin`-sider eller `/api/besok` osv.; kit-en legger dem inn. Har prosjektet en egen middleware,
kjører kit-ens først.

Besøkstelleren på sidene:

```astro
---
import { BESOK } from "@getonnet/emdash-kit/besok";
---
<Fragment set:html={BESOK} />
```

`wrangler.jsonc` trenger bindingene `DB` (D1), `MEDIA` (R2), `EMAIL` (`send_email`) og variabelen `NETTSTED`.

### Sjekkliste for nytt nettsted

Før et nytt nettsted vises for kunden:

1. **SEO-sjekken er på.** `seo` står ikke som `false` i `defineKit` (byggingen advarer «SEO-sjekken i editoren er
   slått av» hvis den gjør det), og `seo.domain`, `seo.places` og `seo.callToAction` er satt for kunden.
2. **Den virker i admin.** Åpne en side og en artikkel i EmDash. I sidefeltet står «SEO-sjekk» med to scorer (SEO og
   AI-synlighet) og Google-forhåndsvisningen. Står det «Noen SEO- og AI-felt mangler», klikk «Legg til feltene»
   (som administrator) og last inn på nytt.
3. **Forhåndsvisningen stemmer med nettsiden.** Tittelen i forhåndsvisningen er den samme som `<title>` på siden, og
   avkrysningen «Uten/Med «Navn» bak tittelen» endrer begge. Bruker sidene blokker eller maler i stedet for
   portableText, lag `seo.hooks` (se under) så panelet ser det besøkende ser.
4. **Malene bruker SEO-feltene:** `getSeoMeta` og `<EmDashHead>` (se «SEO, skript og bilder i sidemalene»), og
   `readAio`/`pageJsonLd`/`faqPageJsonLd` for kort svar og FAQ.

### Hooks (prosjektets tilpasninger)

`src/emdash-kit.ts`:

```ts
import type { KitHooks } from "@getonnet/emdash-kit/config";

// Navn på sidene i «Mest besøkt» på kontrollpanelet (stien uten / til slutt, "/" for forsiden)
export const pageName: KitHooks["pageName"] = (path, lang) => (path === "/" ? (lang === "en" ? "Home page" : "Forsiden") : undefined);
```

### Egne sider i admin

Har nettstedet en egen side i admin (f.eks. booking), legges den i prosjektet (`src/pages/admin/booking.astro`) og
kobles inn med `adminPages`. Kit-en gir den en fane under Tilganger, en lenke etter Medier i begge menyene, og sperrer
den (og sender til `/admin`) for roller uten fanen. `roles` er rollene som har fanen før super admin endrer noe;
super admin har alltid alle. Ikoner: `doc`, `pages`, `media`, `user`, `calendar`.

Siden og API-ene den bruker sjekker tilgangen selv (kit-ens middleware sperrer bare stiene under `/admin`):

```astro
---
const access = (Astro.locals as any).kitAccess;
if (!Astro.locals.user) return Astro.redirect("/_emdash/admin/login?redirect=%2Fadmin%2Fbooking");
if (!access?.tabs.includes("booking")) return Astro.redirect("/admin");
---
```

## Oppdateringer

Kit-en følger [semver](https://semver.org): `1.x.y`.

- **Patch/minor (1.0.1, 1.1.0):** feilrettinger og nye funksjoner som ikke krever endringer i prosjektene. Prosjektene
  henter dem automatisk: arbeidsflyten `.github/workflows/oppdater-emdash.yml` i hvert prosjekt kjører hver morgen
  kl. 09.00 norsk tid,
  oppdaterer kit-en, EmDash og Vibe Editor innenfor samme hovedversjon, bygger, og committer og publiserer bare hvis
  byggingen går gjennom. Nye prosjekter kopierer malen [`maler/oppdater-emdash.yml`](maler/oppdater-emdash.yml)
  (kl. 09.00 norsk tid, sommer- og vintertid) til `.github/workflows/`; den trenger hemmeligheten `CLOUDFLARE_API_TOKEN`
  og en `deploy.yml` som i getonnet-emdash. Bytt `SITE` i malen til nettstedets adresse. Vil et prosjekt ikke ha automatiske
  oppdateringer, slår en administrator av «Oppdater nettstedet automatisk» under Innstillinger → Sikkerhet i EmDash
  (arbeidsflyten spør `/api/auto-oppdatering`), eller lag repo-variabelen `EMDASH_AUTO_UPDATE` = `false` i GitHub.
  «Run workflow» virker fortsatt.
- **Major (2.0.0):** endringer som krever noe i prosjektene (nytt oppsett, ny config). Står i CHANGELOG.md med hva
  som må gjøres; oppdateres for hånd i hvert prosjekt.

Slik slippes en ny versjon:

1. Endre koden her, og oppdater `version` i `package.json` (`VERSION` i `index.mjs` leses derfra).
2. Skriv hva som er endret i `CHANGELOG.md`.
3. `git commit`, `git tag -a v1.0.1 -m "v1.0.1"`, `git push --follow-tags` (taggen må være annotert (`-a`), ellers sendes den ikke med).

Prosjektene får den ved neste kjøring (kl. 09.00 norsk tid), eller med en gang med «Run workflow» på «Oppdater EmDash» i prosjektet.

## Søk i Google (Search Console)

Kortet «Søk i Google» på `/admin` viser «Kommer snart» til dette er gjort (én gang per nettsted):

1. **Google Cloud** (console.cloud.google.com, et prosjekt for GetOnNet holder): slå på «Google Search Console API»,
   lag en tjenestekonto under IAM → Service accounts, og lag en JSON-nøkkel for den (Keys → Add key → JSON).
2. **Search Console**: en *eier* av eiendommen legger til tjenestekontoens e-post (`…@….iam.gserviceaccount.com`)
   under Innstillinger → Brukere og tillatelser, med tillatelsen «Begrenset». Bare eiere kan legge til brukere.
3. **Nettstedet**: `wrangler secret put GSC_SERVICE_ACCOUNT` (lim inn hele JSON-nøkkelen), og i `wrangler.jsonc`
   under `vars`: `"GSC_SITE": "sc-domain:kunde.no"` (domene-eiendom) eller `"https://kunde.no/"` (nettadresse-eiendom).
   Uten `GSC_SITE` brukes `sc-domain:<NETTSTED>`.

**Uten tjenestekonto (anbefalt nå):** Google lar for tiden ikke nye tjenestekontoer legges til i Search Console
(«email not found»). Bruk i stedet support@getonnet.no, som har tilgang til eiendommene: OAuth-klienten «emdash-sokekonsoll»
(Desktop app, internt samtykke «GetOnNet Søkestatistikk») i Google Cloud-prosjektet getonnet-seo-tool. Last ned klientens JSON
og kjør `node scripts/gsc-oauth.mjs <klient.json> gsc-oauth.json`, logg inn som support@getonnet.no, og legg resultatet inn med
`wrangler secret put GSC_OAUTH < gsc-oauth.json` (slett filen etterpå). Samme `GSC_OAUTH` virker for alle nettstedene
support@getonnet.no har tilgang til; sett bare `GSC_SITE` per nettsted.

Samme tjenestekonto kan brukes for alle nettstedene. Tallene hurtigbufres i 6 timer; Search Console ligger 2–3 dager etter.

## SEO, skript og bilder i sidemalene

Kit-en setter ikke inn noe i selve sidene; det gjør sidemalene i prosjektet. For at SEO-feltene og de egne skriptene
skal virke, må hver sidemal (sider, artikler, 404) ha:

```astro
---
import { getSeoMeta } from "emdash";
import { EmDashHead, EmDashBodyStart, EmDashBodyEnd } from "emdash/ui";
import { createPublicPageContext } from "emdash/page";
const seo = getSeoMeta(entry, { siteUrl: Astro.url.origin, path: Astro.url.pathname });
const page = createPublicPageContext({ Astro, kind: "content", title: seo.title, description: seo.description, canonical: seo.canonical, image: seo.ogImage, seo: { robots: seo.robots }, content: { collection: "sider", id: entry.id } });
---
<head>… <EmDashHead page={page} /></head>
<body><EmDashBodyStart page={page} /> … <EmDashBodyEnd page={page} /></body>
```

og samlingene `"supports": ["drafts", "revisions", "seo", …]` i seed-filen. Se AESTO (`src/layouts/Site.astro`) for et
fullt eksempel med sitemap.xml.

Sporing som setter informasjonskapsler (GTM, Analytics, Meta Pixel) krever samtykke fra de besøkende; kit-en har ikke
eget samtykkebanner, så legg det inn sammen med skriptet (f.eks. Cookiebot eller CookieYes).

Bilder: originalene fra mediebiblioteket får 30 dagers hurtigbuffer. Komprimeringen skjer ved opplasting i
EmDash-admin (filvelger og dra-og-slipp); bilder lastet opp før 1.3.0, eller via Vibe Editor, endres ikke.

## E-post fra prosjektet

E-poster prosjektet sender selv (f.eks. fra et kontaktskjema) sendes med `sendEmail` i stedet for `env.EMAIL.send`,
så de kommer med i e-postloggen. Første argument er typen som vises i loggen («skjema» vises som «Skjema»); resten er
det samme som til `env.EMAIL.send`. Kaster videre hvis sendingen feiler, som før.

```ts
import { sendEmail } from "@getonnet/emdash-kit/epost";

await sendEmail("skjema", { from, to, replyTo, subject, text, html, attachments });
```

## SEO-sjekk i editoren

Fra 1.8.0 (laget av Tor for Attitude Tattoo Studio), på som standard fra 1.13.0. Vises i sidefeltet når man
redigerer artikler og sider (eller samlingene i `seo.collections`). Sjekkene er veiledende og endrer ingenting på
siden. `seo: false` slår den av, men byggingen advarer da, for alle GetOnNet-nettsteder skal ha den. Har prosjektet en
egen SEO-sjekk i editoren (en plugin med et panel som heter noe med «SEO», som Attitude), vises bare den.

```js
seo: {
	domain: "kunde.no", // hoveddomenet; tomt = adressen admin vises på
	hosts: ["kunde.getonnet.cloud"], // andre adresser som også er nettstedet (interne lenker, kanonisk URL)
	places: ["Oslo", "Norge"], // steder som teller som konkrete fakta i teksten (standard: Norge, Norway)
	collections: ["artikler", "sider"], // standard: artikler og sider
	// eller per samling: { artikler: { nameInTitle: false }, sider: { schemaTypes: ["WebPage", "FAQPage", "Service"], path: "/" }, artister: { author: false, titleSeparator: " — " } }
	siteName: "Kunde AS", // navnet bak tittelen (standard: brand.name)
	people: { collection: "artister", shortField: "kortnavn" }, // valgfritt: personene på nettstedet (forfattere)
	callToAction: "Bestill time i dag", // eksempelet i tipsene om metabeskrivelse
	defaultLocale: "nb",
	hooks: "./src/seo-sjekk.ts", // valgfritt, se under
},
```

Uten `seo` (eller med `seo: true`) brukes standardene. `path` er adressen foran sluggen (standard: `urlBase`, `/` for
sider). Schema-typene er standard `BlogPosting`, `Article`, `FAQPage`, `WebPage` for artikler og `WebPage`, `FAQPage`,
`Service` for sider (den første foreslås).

**Feltene.** Sjekkene bruker disse feltene på samlingen. Mangler de, viser panelet en knapp «Legg til feltene» for
administratorer, som legger dem til (bare nye, valgfrie felt; ingenting endres eller slettes):

| Felt | Type | Brukes til |
|---|---|---|
| `fokusord`, `fokusord_synonymer` | tekst | det folk søker etter; tittel, beskrivelse og H1 sjekkes mot det |
| `kort_svar` | lang tekst | 40–60 ord øverst på siden, for AI-søk |
| `faq` (`sporsmal`, `svar`) | repeater | spørsmål og svar på siden og som FAQPage |
| `schema_type` | valg | hva siden er (schema.org) |
| `forfatter` | tekst | hvem som skrev teksten (ikke på personsamlingen) |
| `tittel_uten_navn` eller `tittel_med_navn` | avkrysning | nettstedets navn bak tittelen på akkurat denne siden (se under) |

**Navnet bak tittelen** (fra 1.12.0). Fanetittelen er SEO-tittelen med `siteName` bak («Smerteskala | Kunde AS»).
Hver samling har en standard, `nameInTitle` (standard `true`), og hver side et avkrysningsfelt som går mot
standarden, så en tom boks alltid betyr standarden:

| Standard | Feltet i admin | Krysset av |
|---|---|---|
| `nameInTitle: true` | «Uten «Kunde AS» bak tittelen» (`tittel_uten_navn`) | bare SEO-tittelen |
| `nameInTitle: false` | «Med «Kunde AS» bak tittelen» (`tittel_med_navn`) | SEO-tittelen med navnet bak |

Google-forhåndsvisningen i panelet følger dette. Nettsiden må gjøre det samme i malen (`titleSeparator` er skillet,
standard « | »):

```astro
---
import { titleWithName } from "@getonnet/emdash-kit/seo";
const title = titleWithName(entry.data.seo?.title || entry.data.title, entry.data, { name: "Kunde AS", defaultOn: false });
---
```

**På nettsiden** (sidemalene i prosjektet) gjøres feltene om til JSON-LD med hjelperne i kit-en:

```astro
---
import { readAio, faqPageJsonLd, pageJsonLd, authorPerson, jsonLdHtml } from "@getonnet/emdash-kit/seo";
const aio = readAio(entry.data);
const url = new URL(Astro.url.pathname, Astro.site).href;
const graph = [
	pageJsonLd({ type: aio.schemaType, url, name: seo.title, description: seo.description, lang: "nb", origin: Astro.url.origin, dateModified: aio.updatedAt, author: authorPerson(aio.author, [], Astro.url.origin) }),
	faqPageJsonLd(aio.faq, url),
].filter(Boolean);
---
{aio.shortAnswer && <p class="kort-svar">{aio.shortAnswer}</p>}
{graph.map((g) => <script type="application/ld+json" set:html={jsonLdHtml(g)} />)}
```

**Hooks.** Panelet gjetter hva nettsiden viser ut fra feltene. Stemmer ikke det, kan `seo.hooks` (kjører i
nettleseren) overstyre. Hver funksjon får `(ctx, standard)`, der `ctx` er `{ collection, fields, slug, locale, labels,
seoTitle, nameInTitle }` og `standard(ctx)` gir kit-ens svar; returnerer den `undefined`, brukes standardsvaret.

| Hook | Gir | Standard |
|---|---|---|
| `h1` | hovedoverskriften | feltet `title` |
| `title` | fanetittelen (`<title>`) | SEO-tittel eller H1, med nettstedets navn bak når siden skal ha det (`ctx.nameInTitle`) |
| `path` | adressen til siden | `path` + sluggen (med `/en` o.l. foran for andre språk) |
| `headings`, `body`, `images` | overskrifter, brødtekst, bilder | alle innholdsfelt |
| `shareImage` | bildefeltet som blir delingsbilde | `featured_image`, ellers første bildefelt |
| `description` | metabeskrivelse når SEO-beskrivelsen er tom | `excerpt` |
| `faqOnPage` | antall spørsmål som står på siden fra før | 0 |
| `note` | merknad øverst i panelet | ingen |

```ts
// src/seo-sjekk.ts
export const path = (c, standard) => (c.collection === "sider" && c.slug === "forside" ? "/" : undefined);
export const note = (c) => (c.collection === "sider" && c.slug.startsWith("_") ? "Denne siden vises ikke på nettsiden." : null);
```

Reglene (grenser, vekter, tekster) ligger i `src/seo/rules.ts` og kan også importeres fra
`@getonnet/emdash-kit/seo-sjekk`.

## Mobil

Kontrollpanelet, Tilganger og EmDash-admin er laget for telefon også: toppstripe med meny, logo og «Vis nettsted»
under 768 px, felt på minst 16 px (iOS forstørrer ellers siden), knapper store nok for fingeren, og «Se som»-stripen
innenfor skjermen. Test endringer i 390 px bredde (iPhone) i tillegg til datamaskin.

## Ved ny EmDash-versjon

Fra et prosjekt: `node node_modules/@getonnet/emdash-kit/vite-nb.mjs` viser hvor mange admin-tekster som fortsatt er
engelske. Legg nye oversettelser i `translations/emdash-nb.json` her, og slipp en ny patch-versjon.

## Struktur

- `index.mjs` – `defineKit()`: config, Astro-integrasjon (ruter, middleware, virtuell config-modul) og EmDash-oppsett
- `vite-nb.mjs` – norske oversettelser og bytte av navnet EmDash i admin
- `translations/emdash-nb.json` – oversettelsene
- `src/config.ts` – oppsettet på nettstedet, med avledede navn (tabeller, cookies, CSS-variabler `--ek-*`)
- `src/middleware.ts` – EmDash-admin, roller, utlogging, hoveddomene, HSTS
- `src/roller.ts` (også fanene til `adminPages`), `src/besok.ts`, `src/innstillinger.ts` – roller/faner, besøk, innstillinger (D1)
- `src/pages/admin/` – kontrollpanelet, Tilganger og E-postlogg; `src/components/AdminSidebar.astro` – menyen der
- `src/pages/api/` – `besok`, `innstillinger`, `tilganger`, `epostleverandor`
- `src/email-plugin.ts` – e-post med prosjektets profil; `src/epostlogg.ts` – e-postloggen og `sendEmail` (D1)
- `src/scripts-plugin.ts` – egne skript på sidene (page:fragments); `src/admin-extra.ts` – bildekomprimering og skriptfeltene i admin
- `src/besok-snippet.ts` – skriptet for besøkstelleren på sidene
