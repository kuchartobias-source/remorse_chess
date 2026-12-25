# Schizma

Online hra šachové varianty **Schizma** – dva papežové, jen jedna pravá víra. Pokání, zpověď,
Žár Hranic, upalování na hranici, Ignis!, konkláve a křížové výpravy.

**Hrát:** https://kuchartobias-source.github.io/remorse_chess/

Původní nápad na tuto šachovou variantu (Remorse Chess) má [@bardelo_bardalini](https://www.instagram.com/bardelo_bardalini/) na Instagramu.

## Jak hrát ve dvou

**S náhodným hráčem:** na úvodní stránce zvol **Hrát → Online → Hrát s náhodným hráčem** a počkej. Jakmile na totéž
klikne někdo jiný na svém zařízení, hra vás spojí sama a barvy určí los. Aby partie nezůstala viset, prohrává ten, kdo
na tři minuty odejde nebo pět minut netáhne. S cizím hráčem se v chatu posílají jen hotové věty.

**S přítelem:**

1. Zvol **Hrát → Online**, vyber barvu a klikni na **Založit online hru**.
2. Zkopíruj odkaz z panelu **Pozvi soupeře** a pošli ho soupeři.
3. Soupeř odkaz otevře, klikne na **Hrát za …** a můžete hrát. Každý hraje na svém zařízení.

Rozehranou hru lze kdykoliv znovu otevřít stejným odkazem (aplikace si pamatuje, za kterou barvu hraješ).
V online hře je i **chat** (s rychlými frázemi). K dispozici je také režim **Na jednom zařízení**
a **Proti stroji** – soupeřem je neuronová síť, která se hru naučila sama hraním proti sobě
(čtyři úrovně: Anděl, Archanděl, Cherubín, Serafín; výpočet běží přímo v prohlížeči). Pravidla naučí kampaň **Naučit se hrát**.

Proti stroji si jde říct o **radu** nebo **vrátit tah** (výhra se pak nepočítá do zásluhy Zápas s andělem). Po konci každé partie,
i později z Kroniky, ukáže **Rozbor partie** průběh šancí na výhru, nejvýš tři tahy, ve kterých se partie zlomila, a co bylo lepší zahrát.

Za zvláštní kousky v partiích s náhodným hráčem se rozdávají **Zásluhy** (achievementy). Najdeš je v **Kronice**
vedle odehraných partií; ukládají se jen v prohlížeči hráče.

## Technika

- Čistý HTML/CSS/JavaScript bez buildu, hostováno na GitHub Pages.
- Pravidla: `js/engine.js` (bez závislostí), testy v `tests.html` (otevři v prohlížeči přes lokální server,
  např. `python -m http.server`).
- Tahy mezi hráči putují přes dva veřejné servery MQTT (HiveMQ a EMQX, `js/net.js`) – posílají se jen tahy, barva hráče a zprávy
  z chatu pod náhodným 12znakovým názvem místnosti, žádná jména ani osobní údaje. Servery můžou držet poslední stav místnosti,
  hra na tom ale nestojí: kdo je ve hře, pošle příchozímu stav i výsledek partie sám a rozehraná partie je uložená v prohlížeči
  obou hráčů. Pozvánka nese barvu zakladatele, takže soupeř dostane na výběr jen tu volnou. Hledání náhodného hráče běží ve společném kanálu a jeho zprávy se neukládají.
- Zásluhy: `js/merits.js` je počítá z průběhu partie (bez závislosti na vzhledu), `js/merits-ui.js` kreslí pečeti a seznam.
- Výklad nejasných míst pravidel je v [RULES-NOTES.md](RULES-NOTES.md).
- Síť pro hru proti stroji: `model/net.bin` (MLP 1826 → 192 → 64 → 1, váhy float32; vstup zahrnuje i pole v dosahu Hranic) a `js/ai.js`
  (kódování pozice včetně úrovně Žáru, hodnocení, prohledávání 1–4 půltahů); počítá se ve Web Workeru.
- Rada a rozbor partie: silnější rádce `js/mind-core.js` (prohledávání v jádře WebAssembly `js/mind-wasm.js`, síť `model/mind.bin`) běží ve vlastním
  vlákně `js/mind-worker.js` a stáhne se (1,3 MB), až když o něj někdo požádá. Zlomy partie vybírá `js/analysis.js`, kreslí je `js/study.js`.
  Potřebuje WebAssembly SIMD (Chrome 91, Firefox 114, Safari 16.4 a novější); ve starším prohlížeči radí soupeřova síť a rozbor není k dispozici.

Grafika figurek i animace jsou vlastní tvorba (SVG + CSS). Zvukové efekty se syntetizují přímo
v prohlížeči (WebAudio). Hudba na pozadí je vlastní instrumentální skladba v dórském modu na D, kterou hrají skutečné
nahrávky nástrojů z VCSL (CC0) v dozvuku kamenné lodi chrámu: antifona, hymnus, estampie (tanec),
verše, organum, žalozpěv a mezihra se střídají v náhodném pořadí. Po vyhlášení Křížové výpravy hudba
přejde do válečné nálady (bubny, fanfáry, válečný hymnus) a pád Papeže doprovodí znělka Konkláve.
Nahrávky se stahují hned při načtení stránky; prohlížeč zvuk obvykle pustí až po prvním kliknutí.
Podrobnosti a licence: [music/CREDITS.md](music/CREDITS.md). Zapíná a vypíná se ikonou noty.

Předchozí varianta (Kajícné šachy) je dostupná v historii repozitáře.
