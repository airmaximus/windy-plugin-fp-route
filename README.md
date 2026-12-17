# Route FP — Windy plugin

Shows the flight plan sent by **Air Maximus Flight Planner** (from SimBrief) on Windy.com:

- the route with every fix named and its **planned altitude** (FL / ft), TOC and TOD marked;
- a vertical **profile** of the flight and the list of fixes with their times (UTC);
- the aircraft moves along the route when you move Windy's timeline, and the **weather level follows the aircraft's planned altitude** ("Aircraft level"), or stays at the cruise level;
- tap a fix: the map goes there, at the time the aircraft passes it.

For flight simulation only — not for real-world navigation.

## How it is opened

Flight Planner opens `https://www.windy.com/plugin/fp-route/<plan>`, where `<plan>` is the flight plan as base64url JSON:

```json
{ "v": 1, "cs": "AFR4669", "ty": "A320", "d": ["LFMN", 43.6584, 7.2151], "a": ["LFBD", 44.8283, -0.7155],
  "fl": 330, "td": 1797458400, "ta": 1797462258,
  "r": [[43.658, 7.215, "LFMN", 0, 0], [43.578, 3.975, "FJR", 33000, 2315], [44.828, -0.716, "LFBD", 0, 3858]] }
```

`r` = `[lat, lon, name, planned altitude ft, seconds since departure]`. Opening the link sends the encoded plan to Windy. Anyone with the URL can decode it. The plugin also stores the last plan in browser localStorage.

## Development

```
npm i
npm start          # serves https://localhost:9999/plugin.js
```

Then open https://www.windy.com/developer-mode and load that URL.

## Publishing

Repository secret `WINDY_API_KEY` (a *Windy Plugins API* key from https://api.windy.com/keys), then **Actions → publish-plugin → Run workflow**.

Weather data: Windy.com. This plugin is not affiliated with or endorsed by Windy.
