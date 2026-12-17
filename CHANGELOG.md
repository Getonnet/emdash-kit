# Endringer

## 1.16.1 – 17. des 2026

- **«Søk i Google»:** bare ferdige tall fra Search Console, og grafen slutter på siste dag med tall. Før så de siste
  2–3 dagene ut som et fall til null, fordi Search Console ligger etter.

## 1.16.0 – 17. des 2026

Ingen endringer kreves i prosjektene.

- **«Søk i Google» kan også hente tallene som en Google-bruker** (OAuth med refresh token) i stedet for en
  tjenestekonto: hemmeligheten `GSC_OAUTH` med `{client_id, client_secret, refresh_token}`, laget med
  `node scripts/gsc-oauth.mjs <OAuth-klient.json> <utfil.json>`. Går foran `GSC_SERVICE_ACCOUNT` når begge er satt.
  Trengs fordi Google for tiden ikke lar nye tjenestekontoer legges til i Search Console («email not found»).

## 1.15.0 – 17. des 2026

Ingen endringer kreves i prosjektene. Kortet viser «Kommer snart» som før til tjenestekontoen er satt opp.

- **«Søk i Google» på kontrollpanelet med ekte tall fra Search Console**: visninger (flate) og klikk (stiplet linje)
  per dag for perioden som er valgt, med tall når musen er over grafen, og visninger, klikk og snittposisjon under.
  Hentes med en tjenestekonto fra Google Cloud (`GSC_SERVICE_ACCOUNT`, hele JSON-nøkkelen som hemmelighet) og
  eiendommen i `GSC_SITE` (`sc-domain:kunde.no` eller `https://kunde.no/`; uten den brukes `sc-domain:<NETTSTED>`).
  Svarene hurtigbufres i 6 timer. Har tjenestekontoen ikke tilgang, står det «Ikke tilgang» på kortet (og feilen i loggen).
  Se «Søk i Google (Search Console)» i README.

## 1.14.0 – 16. des 2026

Ingen endringer kreves i prosjektene.

- **«Kommer snart»** under Innstillinger → Generelt (bare administratorer): en bryter som viser en enkel side med
  logoen, en overskrift og en undertekst i stedet for nettstedet. Overskriften og underteksten kan endres (tomme felt
  gir «Kommer snart» og «Vi jobber med en ny nettside. Kom gjerne tilbake om litt.»), og «Forhåndsvis» viser siden.
  Innloggede ser nettstedet som vanlig, og kontrollpanelet viser at «Kommer snart» er på. Siden svarer 503 med
  `Retry-After` og `noindex`, så søkemotorene venter i stedet for å fjerne sidene, og ingenting lagres i
  Cloudflare-cachen mens den er på. Admin, API-ene og filer (bilder, skrift, robots.txt) er åpne som før.
  Lagres i `<prefix>_settings` (`coming_soon`).

## 1.13.1 – 11. des 2026

Ingen endringer kreves i prosjektene.

- **Admin lagres aldri i Cloudflare-cachen.** Har prosjektet Astro-cache med `routeRules` (f.eks. Mitek:
  `"/[slug]": { maxAge: 300, swr: 3600 }`), traff regelen også kontrollpanelet på `/admin`. Svaret «gå til innloggingen»
  ble lagret, så innloggede brukere ble sendt til innloggingen i ring, og en innlogget brukers kontrollpanel kunne i
  verste fall bli vist til andre. Middlewaren slår nå av cachen for `/admin` og `/_emdash` (`context.cache.set(false)`),
  og Astro sender da `no-store`.

## 1.13.0 – 11. des 2026

Ingen endringer kreves i prosjektene. Lagrede SEO-data (SEO-tittel, beskrivelse, fokusord, kort svar, FAQ, schema-type,
forfatter, navnet bak tittelen) brukes som før; ingen felt endres eller slettes.

- **SEO-sjekken er på som standard** (ønsket av Tor etter Mitek): `seo` er nå `true` uten at prosjektet setter det,
  så alle nettsteder på kit-en får SEO-score, AI-synlighet og Google-forhåndsvisning når man redigerer artikler og
  sider. Nettsteder uten `seo` i `defineKit` (Børsball, Magic of Norway, Trening for deg) får panelet ved neste
  oppdatering; feltene det bruker legges til med «Legg til feltene» (administratorer). Sett gjerne `seo.domain`,
  `seo.places` og `seo.callToAction` for nettstedet.
- **Vakt:** `seo: false` gir en advarsel i byggingen («SEO-sjekken i editoren er slått av»). README har en sjekkliste
  for nye nettsteder, og how-to-PDF-en sier det samme i promptene og i en merknad under dem.
- **Ingen dobbel sjekk:** har prosjektet en egen SEO-sjekk i editoren (et plugin-panel med «SEO» i navnet, som
  Attitude sin `src/seo-feedback`), vises bare den.

## 1.12.0 – 10. des 2026

Ingen endringer kreves i prosjektene. For å bruke valget: se under.

- **Nettstedets navn bak tittelen, valgt per side** (ønsket av Marius hos Attitude): SEO-sjekken legger til et
  avkrysningsfelt med «Legg til feltene». Hver samling har en standard, `seo.collections.<samling>.nameInTitle`
  (standard på), og boksen går mot den: «Uten «Navn» bak tittelen» når standarden er på, «Med «Navn» bak
  tittelen» når den er av. Google-forhåndsvisningen følger valget. `seo.siteName` (standard `brand.name`) er navnet,
  `titleSeparator` per samling skillet (standard « | »). Nettsiden gjør det samme med `titleWithName` fra
  `@getonnet/emdash-kit/seo` i malen (README, «SEO-sjekk i editoren»). Hooks får `ctx.nameInTitle`.

## 1.11.1 – 10. des 2026

Ingen endringer kreves i prosjektene.

- **«Glemt passordet?» viste «Feil e-post eller passord.»** (meldt av Tor): etter at innloggingslenken var sendt,
  skjulte kit-en EmDash sin «Sjekk e-posten din» og viste passordskjemaet igjen. Nettleseren fylte da inn det
  lagrede passordet og prøvde å logge inn med det. Nå står bekreftelsen, og lenken på e-post virker som før.

## 1.11.0 – 9. des 2026

Ingen endringer kreves i prosjektene.

- **GetOnNet-logoen som profilbilde:** alle brukere med e-post på `@getonnet.no` eller `@getonnet.agency` får den
  røde «G»-en som profilbilde, både i EmDash (Brukere og der brukeren ellers vises) og på brukerkortet nederst i
  menyen i EmDash og på `/admin` (ønsket av Tor). Settes av seg selv når admin åpnes, også for nye brukere, og
  overskriver et annet profilbilde. Andre brukere beholder initialene. Domenene står i `src/avatar.ts`.

## 1.10.1 – 9. des 2026

Ingen endringer kreves i prosjektene.

- **Ventende invitasjoner:** «Ny invitasjon sendt til …» er grønn i stedet for i aksentfargen, som er rød hos noen
  (f.eks. GetOnNet) og fikk meldingen til å se ut som en feil. Feilmeldinger er fortsatt røde, også i mørk modus.

## 1.10.0 – 9. des 2026

Ingen endringer kreves i prosjektene.

- **Ventende invitasjoner under Brukere:** EmDash viser bare brukere som har godtatt invitasjonen, så de som er
  invitert men ikke har laget konto ennå, var usynlige (meldt av Tor). Nå står de i «Ventende invitasjoner» under
  tabellen, med rolle, hvem som inviterte, når, og hvor lenge lenken gjelder (utløpte vises også). «Send på nytt»
  sender en ny invitasjon med samme rolle og fjerner de gamle lenkene, «Trekk tilbake» gjør lenken ugyldig. Bare for
  administratorer. API: `/api/invitasjoner`.

## 1.9.0 – 7. des 2026

Ingen endringer kreves i prosjektene. Skjemaer kommer med i loggen når de sendes med `sendEmail` (se under).

- **E-postlogg** (bare superadmin) på `/admin/epostlogg`, i menyen etter Utvidelser: hver e-post nettstedet sender
  (invitasjoner, innloggingslenker, test-e-post og skjemaer) med tid, type, mottaker, emne og om den ble sendt eller
  feilet, med feilmeldingen fra Cloudflare. Filter «Feilet». Selve teksten og vedlegg lagres ikke. Radene lagres i D1
  (`<prefix>_email_log`, lages av seg selv) og slettes etter 90 dager. En feil i loggen stopper aldri e-posten.
- **`sendEmail` for prosjektets egne e-poster:** `import { sendEmail } from "@getonnet/emdash-kit/epost"`, så
  `await sendEmail("skjema", { from, to, subject, text, html, … })` i stedet for `env.EMAIL.send(…)`. Sender og logger;
  kaster videre ved feil som før.

## 1.8.0 – 3. des 2026

Ingen endringer kreves i prosjektene. Ny, valgfri innstilling i `defineKit` (laget av Tor for Attitude Tattoo Studio,
flyttet til kit-en så alle nettstedene kan bruke den):

- **SEO-sjekk i editoren (`seo`):** et panel i sidefeltet når man redigerer artikler og sider, med SEO-score og
  AI-synlighet, forhåndsvisning i Google (PC og mobil), og sjekker av fokusord, adresse, overskrifter, bilder, lenker,
  like titler, delingsbilde, kort svar, FAQ, schema-type, forfatter og dato. Mangler SEO- og AI-feltene på samlingen,
  kan en administrator legge dem til med knappen «Legg til feltene» (FAQ-underfeltene er valgfrie, så en tom rad ikke
  stopper autolagring). Nettstedet settes med `domain`, `hosts`, `places`, `people` og `collections`, og
  `seo.hooks` kan overstyre hva panelet tror nettsiden viser (H1, tittel, adresse o.l.). Se README.
- **JSON-LD-hjelpere for sidemalene:** `@getonnet/emdash-kit/seo` (`readAio`, `pageJsonLd`, `faqPageJsonLd`,
  `authorPerson`, `jsonLdHtml`) gjør feltene om til schema.org for Google og AI-søk. Virksomhetstyper (f.eks.
  TattooParlor) blir en WebPage om virksomheten.

## 1.7.1 – 3. des 2026

Ingen endringer kreves i prosjektene.

- **Sporing av mediebruk (EmDash 1.7) settes opp av seg selv:** EmDash viser varselet «Sett opp sporing av mediebruk» på
  Medier til noen har vært inne på Innstillinger → Sporing av mediebruk og latt siden stå åpen, og den siden var skjult
  av kit-en. Nå slår kit-en sporingen på og indekserer eksisterende innhold i bakgrunnen når en administrator er i
  EmDash (én gang per økt når alt er klart), så varselet forsvinner av seg selv. Ved feil stopper den, og varselet og
  siden viser hva som må gjøres.
- **Innstillinger → Sporing av mediebruk vises igjen** (fjernet fra `hiddenAdminPaths`), så knappen i varselet virker
  hvis sporingen trenger oppmerksomhet.

## 1.7.0 – 3. des 2026

Ingen endringer kreves i prosjektene. To nye, valgfrie innstillinger i `defineKit` (fra Trening For Deg, som går over
til kit-en med denne versjonen):

- **Egne sider i admin (`adminPages`):** et nettsted kan koble inn sine egne sider under `/admin/…` (f.eks. booking).
  Hver side får en fane under Tilganger (super admin velger hvilke roller som ser den; `roles` gir standarden), en lenke
  etter Medier både på kontrollpanelet og i EmDash-menyen (også på mobil), og kit-en sperrer siden for roller uten
  fanen. Siden selv ligger i prosjektet og leser tilgangen fra `Astro.locals.kitAccess`. Nytt ikon: `calendar`.
- **Egne tekster på kontrollpanelet (`dashboardTexts`):** `{ nb: { writeNew: "Skriv en nyhet", … }, en: { … } }` går
  foran kit-ens tekster (nøklene står i `src/pages/admin/_i18n.ts`). `guide` kan være en liste med steg, der `{draft}`
  byttes med tillegget om utkast for roller som ikke kan publisere.

## 1.6.2 – 3. des 2026

Ingen endringer kreves i prosjektene.

- **Innstillinger → Sikkerhet:** kortet på Innstillinger sier «Administrer passordet og innloggingen din» i stedet for
  passnøkler.

## 1.6.1 – 3. des 2026

Ingen endringer kreves i prosjektene.

- **Riktig tekst i veiledningen på kontrollpanelet:** «Du logger inn med e-postadressen din og passordet ditt» i stedet
  for passnøkkel (også på engelsk).
- **«Superadmin» i ett ord** i rollenavnene og på Tilganger.
- **Uten utropstegn** i «Velkommen til {siteName}».
- **Gjennomlest norsk admin:** rundt 45 oversettelser rettet (bestemt form i feilmeldinger som «Kunne ikke hente menyen»,
  «slugen», «widgeter» og «API-tokener» likt overalt, manglende punktum og komma, stive formuleringer).
- **E-post:** flyttet nettsted ber om innlogging med e-post og passord i stedet for passnøkkel, og bedre tekst i
  test-e-posten.
- README: «superadmin» i ett ord.

## 1.6.0 – 24. nov 2026

Ingen endringer kreves i prosjektene. Alt fra 1.6.0-beta.1 til beta.3 (under) er med. Viktig for kundene:
alle brukere må lage et passord neste gang de åpner admin, og logger deretter inn med e-post og passord.

- **Innlogging med e-post og passord i stedet for passnøkkel** (innlogging, invitasjoner, Innstillinger → Sikkerhet,
  «Sist innlogget» under Brukere), raskere innlogging og riktig tekst for brukere uten passord.
- **Utvidelser for super admin:** installerte plugins med versjon, også kit-ens egen.

## 1.6.0-beta.3 – 24. nov 2026

Forhåndsversjon, bare i getonnet-emdash.

- **Raskere innlogging med passord:** stengning og bruker hentes i én tur til databasen, og resultatet (feil forsøk
  eller sist innlogget) lagres i én tur til, i stedet for opptil 10 spørringer etter hverandre. Tabellene lages med
  én spørring. «Har passord» huskes i minnet, så sidene i admin slipper en databasespørring hver gang.

## 1.6.0-beta.2 – 24. nov 2026

Forhåndsversjon, bare i getonnet-emdash.

- **Innstillinger → Sikkerhet uten passord:** åpnes siden direkte (uten `?passord=ny`) av en bruker som ikke har
  passord ennå, står det nå «Lag et passord for å fortsette» i stedet for teksten for brukere som har passord.

## 1.6.0-beta.1 – 24. nov 2026

Forhåndsversjon, bare i getonnet-emdash. Ingen endringer kreves i prosjektene.

- **Innlogging med e-post og passord i stedet for passnøkkel:** innloggingssiden viser e-post og passord, og
  «Glemt passordet?» sender EmDash sin innloggingslenke. Invitasjoner ber om navn og passord. Under Innstillinger →
  Sikkerhet lager eller bytter man passord; passnøklene er skjult der. Brukere uten passord (alle som finnes fra før)
  sendes dit og må lage et før de kommer videre i admin. Passordene lagres som PBKDF2-SHA256 (100 000 runder) i
  D1-tabellen `<prefix>_passwords`. 5 feil forsøk per e-post (30 per IP-adresse) på 15 minutter stenger innloggingen
  i 15 minutter (`<prefix>_login_attempts`). Nye API-er: `/api/passord`, `/api/passord/logg-inn`,
  `/api/passord/invitasjon`. Ny avhengighet: `@emdash-cms/auth` (samme pakke som EmDash bruker).
  Under Brukere viser «Sist innlogget» innloggingene med passord (`<prefix>_last_logins`; EmDash regner det ellers ut
  fra passnøklene), og passnøkkel-kolonnen og -boksen er skjult. «Send gjenopprettingslenke» sender en
  innloggingslenke, så brukeren kan bytte passord under Sikkerhet.
  Merk: første administrator på et helt nytt nettsted lages fortsatt med passnøkkel i EmDash sitt oppsett, og bytte
  av passord logger ikke ut andre innlogginger (de utløper ved midnatt når automatisk utlogging er på).
- **Utvidelser for super admin:** nytt menypunkt etter Tilganger (EmDash-admin og `/admin`) med installerte plugins
  og versjonene deres. Bare super admin får åpne siden. Kit-ens egne plugins heter «emdash-kit · e-post» og
  «emdash-kit · skript og Vibe Editor-plassering» og viser kit-versjonen (før alltid 1.0.0).

## 1.5.0 – 18. nov 2026

Ingen endringer kreves i prosjektene. Prosjekter som har `emdash-vibe-editor` i package.json kan beholde den.

- **Vibe Editor-bryteren flyttes hvis noe ligger over den:** ligger f.eks. en chat-knapp nede til høyre over Vibe
  Editor sin bryter, flyttes bryteren (og knappene over den) mot venstre til den kan klikkes. Bare for innloggede
  redaktører; gjelder også i redigeringsmodus.

## 1.5.0-beta.1 – 18. nov 2026

Forhåndsversjon, bare i getonnet-emdash. Alt under er med i 1.5.0. Prosjekter som har `emdash-vibe-editor` i package.json kan beholde den.

- **Vibe Editor følger med kit-en:** `emdash-vibe-editor` er nå en vanlig avhengighet av kit-en, så nye prosjekter
  trenger bare `pnpm add "github:Getonnet/emdash-kit#semver:^1.0.0"`. På som standard; `vibeEditor: false` slår av.
  Kit-en peker EmDash til sin egen kopi av pakken, så det virker også når prosjektet ikke har pakken selv (pnpm).
- **Vibe Editor etter innlogging via `/admin`:** kontrollpanelet setter flagget Vibe Editor trenger på nettsiden
  (før ble det bare satt i EmDash-adminen), for roller med fanen «Vibe Editor».
- **«Sjekk e-posten din»:** Gmail-knappen åpner `mail.google.com/mail/?authuser=<e-post>` i stedet for
  `/mail/u/<e-post>/`, som ga «Temporary Error» når akkurat den kontoen ikke var logget inn i nettleseren.

## 1.4.0 – 17. nov 2026

Ingen endringer kreves i prosjektene for å få bryteren. For at GitHub skal lese den, må «Oppdater EmDash» i prosjektet
ha `SITE` og sjekken mot `/api/auto-oppdatering` i jobben «tid» (se `maler/oppdater-emdash.yml`). Uten den oppdateres
nettstedet som før.

- **Bryter for automatisk oppdatering:** «Oppdater nettstedet automatisk» under Innstillinger → Sikkerhet i EmDash
  (bare administratorer, på som standard). Slått av hopper arbeidsflyten over kjøringen kl. 09.00; «Run workflow»
  virker fortsatt. Svarer ikke nettstedet, kjører arbeidsflyten likevel, så en feilretting kan komme ut.
- Nytt åpent endepunkt `/api/auto-oppdatering` (`{ "autoUpdate": true|false }`), og `/api/innstillinger` gir og tar `autoUpdate`.
- Repo-variabelen `EMDASH_AUTO_UPDATE` = `false` i GitHub virker fortsatt og overstyrer.

## 1.3.0 – 17. nov 2026

Ingen endringer kreves i prosjektene. Begge funksjonene er på som standard og kan slås av.

- **Bildekomprimering ved opplasting:** bilder krympes i nettleseren før EmDash laster dem opp (filvelger og
  dra-og-slipp): lengste side høyst 2560 px, JPEG forblir JPEG, PNG og WebP blir WebP (gjennomsiktighet beholdes),
  EXIF og GPS-posisjon fjernes. Små bilder og bilder som ikke blir mindre lastes opp som de er. Virker uten
  Cloudflare Images. `images: { maxSize, quality }` eller `images: false`.
- **Sporing og egne skript:** tre felt under Innstillinger → SEO i EmDash (i `<head>`, rett etter `<body>`, før
  `</body>`) for Google Tag Manager, Analytics, Meta Pixel o.l. Bare administratorer. Settes inn på alle sider med
  `<EmDashHead>`/`<EmDashBodyStart>`/`<EmDashBodyEnd>`, innen et halvt minutt etter lagring. `scripts: false` slår av.
- `/api/innstillinger` gir og tar også `scripts`.

## 1.2.1 – 16. nov 2026

Ingen endringer kreves i prosjektene.

- **Brukermenyen:** lange e-postadresser og navn brytes over flere linjer i stedet for å stikke ut av boksen
  (EmDash-admin og kontrollpanelet).

## 1.2.0 – 16. nov 2026

Ingen endringer kreves i prosjektene. Nye valg (alle valgfrie), hentet fra Attitude Tattoo Studio:

- **Mørk modus:** `brand.mode: "dark"` gir mørk EmDash-admin, kontrollpanel, Tilganger og e-post (standard `"light"`, som før).
  Nye farger med standardverdier: `darkText` (tekst på mørke flater, før fast hvit), `sand`/`sandInk` (merkelappen
  Utkast) og `shadow` (skygger; standard tekstfargen i lys modus, svart i mørk). `brand.headingWeight` (standard 400).
- **Flere samlinger:** `collections.extra: [{ slug, tab, urlBase?, icon?, nb, en }]` gir hver samling en egen fane i
  menyen og under Tilganger (sperres som Artikler og Sider), og navn under «Mest besøkt» når `urlBase` er satt.
- **Oversatt innhold:** `contentLocale` (f.eks. `"nb"`) lister bare ett språk på kontrollpanelet.
- **hooks.pageName** får et tredje argument, `named(path)`, med navnet kit-en selv finner (artikler og ekstra samlinger).
- **E-post:** `email.logo` ({ src, width, height }, PNG/JPG) i stedet for ordmerket som tekst, `email.links` gjør deler
  av firmalinjen til lenker i bunntekstens farge (ellers gjør Gmail adresse og telefon blå), og `email.headingFont`.
- **Alle prosjekter:** hovedknappene («Lagre», «Publiser») og brytere/avkrysningsbokser i EmDash bruker hovedfargen
  (før EmDash-blå), og ugyldige valg (`brand.mode`, `collections.extra`) gir tydelig feilmelding.

## 1.1.0 – 16. nov 2026

Ingen endringer kreves i prosjektene.

- **Mobil:** toppstripe med meny, logo og «Vis nettsted» på kontrollpanelet, Tilganger og EmDash-admin (før: en løs
  menyknapp over innholdet og en tom stripe i EmDash). Snarveiene på kontrollpanelet vises som en liste. Felt er
  16 px, så iOS ikke forstørrer siden. Større knapper, filtrene sveipes sidelengs, besøksgrafen kan dras med
  fingeren, og «Se som»-stripen holder seg innenfor skjermen. Lukket meny er utenfor tab-rekkefølgen, og siden låses
  mens menyen er åpen. Logoen på innloggingen har fornuftig størrelse.
- **Gjenbruk i andre prosjekter:** Vibe Editor kan slås av (`vibeEditor: false`), og pakken er da valgfri; fanene for
  Vibe Editor forsvinner fra Tilganger. Nytt valg `extraHiddenAdminPaths`. Uten logo vises navnet som tekst, uten
  ikon brukes logoen. Tydelige feil og advarsler for manglende hooks-fil, oversettelsesfil eller samlinger.
  `VERSION` leses fra package.json.
- **Besøksteller:** sider med æøå i adressen telles (lagres som vanlig tekst), og sider som bare begynner med
  «/admin» (f.eks. /administrasjon) telles også.
- **Tilganger:** rollene sjekkes før noe lagres, ukjente brukere avvises, og feil gir en melding i stedet for krasj.
- **Ellers:** norsk-som-standard-videresendingen gjelder bare sidevisninger (ingen løkke for andre forespørsler),
  Gmail-knappen virker uten avsenderadresse, e-posten bruker kortfargen fra oppsettet, og «Se som»-knappen bruker
  tekstfargen for hovedfargen.

## 1.0.0 – 16. nov 2026

Første versjon, hentet ut av getonnet-emdash (som igjen bygger på AESTO og Trening For Deg).

- Kontrollpanel (`/admin`), Roller og tilganger (`/admin/tilganger`), API-er (`/api/besok`, `/api/innstillinger`,
  `/api/tilganger`, `/api/epostleverandor`) og middleware legges inn av `defineKit().integration`.
- Farger, skrift, logo, ikon, navn, firmaopplysninger, D1-forstavelse og samlinger fra config (`defineKit({...})`).
- E-post-plugin med prosjektets profil, norske oversettelser (EmDash 1.5) og Vibe Editor via `defineKit().emdash`.
- Norsk som standard i EmDash-admin; sammenslått meny viser ikonet og har riktig justering; stilt 404 i prosjektet.
