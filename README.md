# CV Studio

Een gratis, offline CV-maker die volledig in je browser draait. Vul je gegevens in, kies een van de drie templates, bekijk het resultaat live en download je CV als PDF. Geen account, geen server, geen tracking.

**Live:** <https://asfdfewfwfw.github.io/cv-studio/>

![CV Studio](assets/og-image.png)

## Snel starten

Dubbelklik op `Start CV Studio.bat` (of direct op `index.html`). De bat opent de site in je standaardbrowser. Meer is niet nodig: geen installatie, geen build, geen internetverbinding.

- Werkt in moderne browsers (Edge, Chrome, Firefox, Safari).
- Krijg je bij het openen van de bat een Windows-beveiligingsmelding omdat het bestand van internet komt? Kies **Meer informatie → Toch uitvoeren**, of open `index.html` gewoon direct.
- Bij de eerste keer openen zie je het voorbeeld-CV van Sanne de Vries (fictief). Klik op **Begin met je eigen CV** of bewerk gewoon een veld om je eigen gegevens in te vullen.
- Je voortgang wordt automatisch bewaard in de browser (`localStorage`).

## Wat kan het?

- **Drie templates** — Premium (met donkere zijbalk en optionele profielfoto), Editorial (elegant, met sectienummers) en ATS (simpel en cv-lezer-vriendelijk).
- **Live voorbeeld** — elke wijziging verschijnt direct op een A4-pagina. Bovenaan zie je of je CV op één pagina past.
- **Accentkleur** — kies een van de voorgedefinieerde kleuren of stel een eigen kleur in.
- **Ondersteunde onderdelen** — persoonlijke gegevens, profielschets, werkervaring, opleiding, vaardigheden, talen, tools, certificaten en extra's.
- **Profielfoto** — optioneel, wordt verkleind en alleen in het Premium-template getoond.
- **Back-up** — sla je CV op als JSON-bestand en laad het later terug, ook op een ander apparaat of in een andere browser.
- **Voorbeeldpagina's** — in `voorbeeld/` staat een fictieve persoonlijke CV-website, een bijbehorende PDF en een ATS-voorbeeld.

## PDF opslaan

1. Klik rechtsboven op **Download PDF**.
2. Klik op **Open printvenster**.
3. Kies in het printvenster:
   - Bestemming: **Opslaan als PDF**
   - Papierformaat: **A4**
   - Marges: **Geen**
   - **Achtergrondafbeeldingen** aan (voor de donkere zijbalk)
4. Klik op **Opslaan**.

De meeste browsers onthouden deze keuzes, dus de volgende keer gaat het sneller. `Ctrl+P` werkt ook: de printstylesheet verbergt de editor en print alleen het CV.

> Houd je CV het liefst op één A4. De teller boven het voorbeeld kleurt oranje zodra je CV langer wordt; bij Premium kan de donkere zijbalk bij meerdere pagina's minder mooi doorlopen. Kort dan wat tekst in of kies een template zonder zijbalk.

## Privacy

- Alle gegevens blijven lokaal in jouw browser. Er wordt niets verstuurd, opgeslagen of geanalyseerd.
- De app gebruikt geen externe fonts, scripts, afbeeldingen of netwerkverzoeken en werkt dus volledig offline.
- Je opslag staat per browser en per apparaat. Browsergegevens wissen verwijdert ook je CV; maak dan eerst een back-up via **Back-up opslaan** onderaan de editor.
- De profielfoto wordt lokaal verkleind en als data-URL in dezelfde browseropslag bewaard.

## Online zetten en delen

De hele map `cv-studio` is een statische site. Je kunt hem zonder aanpassingen hosten:

- **Netlify Drop** — ga naar <https://app.netlify.com/drop> en sleep de map `cv-studio` naar de pagina. Je krijgt direct een deelbare link.
- **GitHub Pages** — push de map naar een repository en zet Pages aan (branch `main`, map `/root`).
- **Cloudflare Pages / Vercel** — koppel de repository of upload de map; er is geen build-stap of framework nodig.

Alle paden in de app zijn relatief, dus de site werkt ook in een submap of op een eigen domein. De `og:image` en `og:url` in `index.html` staan ingesteld op de huidige GitHub Pages-adres; pas die aan als je de site ergens anders host, zodat linkjes op social media de juiste preview-afbeelding tonen.

## Projectstructuur

```text
cv-studio/
├── index.html                     De CV-maker (HTML)
├── Start CV Studio.bat            Dubbelklik om de site in je browser te openen
├── assets/
│   ├── css/app.css                Alle styles: app + drie CV-templates + printregels
│   ├── js/app.js                  Alle logica: data, editor, preview, opslag, back-up
│   └── og-image.png               Preview-afbeelding voor social media
├── voorbeeld/
│   ├── persoonlijke-website.html  Voorbeeld van een persoonlijke CV-website (fictief)
│   ├── sanne-de-vries-cv.pdf      Bijbehorende voorbeeld-PDF
│   └── sanne-de-vries-ats.html    Bijbehorende ATS-voorbeeldpagina
└── README.md
```

De app heeft geen dependencies en gebruikt geen build-tool. `index.html` laadt alleen `assets/css/app.css` en `assets/js/app.js`.

## Aanpassen

- **Kleuren en basisstijlen** van de app: pas de variabelen in `:root` bovenaan `assets/css/app.css` aan.
- **Voorbeelddata**: het `DEMO`-object bovenin `assets/js/app.js` bevat de fictieve gegevens van Sanne de Vries. Handig als je een vast startpunt voor een bepaalde doelgroep wilt.
- **Templates**: de CV-opmaak staat in `assets/css/app.css` onder het kopje `CV-TEMPLATES`; de HTML wordt opgebouwd in `premiumTemplate()`, `editorialTemplate()` en `atsTemplate()` in `assets/js/app.js`.
- **Eigen gegevens**: je hoeft niets in de code aan te passen — vul ze gewoon in via de editor. De app bewaart ze in `localStorage` onder de sleutel `cvstudio.v1`.

## Tips

- Houd vaardigheden kort en concreet (8–10 sterke punten) en begin elk ervaringspunt met een werkwoord en een resultaat.
- Gebruik **Back-up opslaan** voordat je browsergegevens wist of van apparaat wisselt.
- De voorbeeldpagina's in `voorbeeld/` zijn volledig fictief en staan los van de editor. Je kunt ze laten staan als demo of verwijderen als je alleen de maker wilt hosten; de link onderaan de editor verwijst ernaar.
