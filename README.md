# Twenty Litres

**How long would your water take to carry?**

Twenty Litres turns an ordinary day of household water use into 20-litre jerrycans, kilograms to lift and hours of walking, then shows how many people in any country still live without a basic drinking water service. It is built for UN Sustainable Development Goal 6, target 6.1: safe and affordable drinking water for all.

![Your day on the 24-hour clock](assets/01-your-day-desktop.png)

## The problem

In 2024, 696 million people had no basic drinking water service (WHO/UNICEF JMP). Their water was more than 30 minutes away, round trip, or came from an unprotected well, spring, river or pond. For people with a tap at home, that number is abstract. Twenty Litres makes it physical: the same water you use without thinking, carried one can at a time, on a clock.

## Who it is for

Students and teachers, mostly in places where water comes from a tap. A class can run it in five minutes: everyone sets their own day, compares the clocks, then picks a country to see who really lives this way.

## What it does

1. **Your day.** Sliders for shower minutes, toilet flushes, tap minutes, laundry loads a week, and drinking and cooking water. Switch between standard and water-saving fixtures. The page adds it up in litres.
2. **The carry.** Litres become 20-litre cans (a part-full can is still a whole trip) and kilograms to lift. Each can is one round trip; the trips fill a 24-hour clock that starts at 6 am. Past a 16-hour waking day, the clock turns rust red.
3. **The turn.** Nobody can carry that every day. The page puts your day next to the WHO minimum for basic health and hygiene: 20 litres a person a day, one can.
4. **Who carries water today.** Pick any country or region. The page shows how many people had no basic drinking water service in the latest year, split into the three levels below basic (an improved source over 30 minutes away, an unprotected well or spring, surface water), the whole JMP service ladder, and the 2000 to 2024 trend.
5. **Method and sources.** Every constant, formula, citation and licence is on the page.

Gaps in the data stay gaps: where the JMP publishes no estimate for a level, the page says "no estimate" and marks totals "at least", never zero. The page state lives in the URL hash, so a teacher can share a set-up. It works offline once loaded, and nothing you enter leaves your browser.

![Who carries water today, Ethiopia](assets/04-ethiopia.png)

## Run it

Requires Node 22 or newer (tested on Node 26).

```sh
npm install
npm run dev        # local development server
npm run build      # static site in dist/
npm run preview    # serve dist/
npm test           # unit tests for the maths and the data
```

`dist/` is a plain static site with relative paths, so it can be hosted on GitHub Pages or any static host.

To rebuild the bundled data from the CSV in `data-raw/`:

```sh
npm run data
```

Browser end-to-end check (drives the core flow in Chromium and saves the screenshots in `assets/`):

```sh
npm run build
CHROME_PATH=/path/to/chrome npm run e2e
```

## How the numbers are made

```
litres per person = shower minutes x shower flow + flushes x flush volume + tap minutes x tap flow
                  + laundry loads per week x load volume / 7 + drinking and cooking litres
trips  = round up (litres per person x people / 20)
hours  = trips x round-trip minutes / 60
```

| Constant | Standard | Water-saving | Source |
|---|---|---|---|
| Shower | 2.5 gal (9.5 L) a minute | 2.0 gal (7.6 L) a minute | US EPA WaterSense, Showerheads |
| Toilet | 1.6 gal (6.1 L) a flush | 1.28 gal (4.8 L) a flush | US EPA WaterSense, Residential Toilets |
| Tap | 2.2 gal (8.3 L) a minute | 1.5 gal (5.7 L) a minute | US EPA WaterSense, Bathroom Faucets |
| Washing machine | 20 gal (76 L) a load | 14 gal (53 L) a load | ENERGY STAR, Clothes Washers |
| Minimum for health and hygiene | 20 L a person a day | | WHO Technical Note 9 (2013) |
| Basic service | round trip of 30 minutes or less | | WHO/UNICEF JMP |

The walk is a thought experiment, not a model of any real household: one person, one full 20-litre can per round trip, about one kilogram per litre.

## Tech

- TypeScript, HTML and CSS, no framework; Vite for the build; Vitest for unit tests; Playwright (playwright-core) for the browser check.
- Hand-drawn SVG for the clock, the jerrycans and the trend chart.
- Fonts: Fraunces and Public Sans (SIL Open Font License), self-hosted through Fontsource.

## Data and licences

- Code: MIT (see `LICENSE`).
- Drinking water service levels, 2000 to 2024: WHO/UNICEF Joint Monitoring Programme for Water Supply, Sanitation and Hygiene (2025), "Estimates for drinking water, sanitation and hygiene services by country (2000-2024)", https://washdata.org/data, licensed CC BY-NC-SA 3.0 IGO; processed by Our World in Data, https://ourworldindata.org/grapher/drinking-water-service-coverage, CC BY 4.0. The trimmed copy in `src/data/water.json` is derived from that data and shared under the same terms.
- Flow rates: US EPA WaterSense (showerheads, residential toilets, bathroom faucets) and ENERGY STAR (clothes washers).
- Water quantity: WHO, Technical Notes on Drinking-Water, Sanitation and Hygiene in Emergencies, Note 9, "How much water is needed in emergencies" (2013).

## Known limits

- The household flow rates are US standards. Fixtures elsewhere differ; the water-saving setting shows the range.
- Country figures are for the latest JMP year (2024) and include only the three service levels below basic in the headline count. Some countries have no estimate for some levels.
- English only.
