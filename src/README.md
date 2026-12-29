# SkyChart HTML

A single-file, offline browser version of skychart-flask. Open `skychart.html`; no server needed.

* Alt-Az sky chart: 15.5k stars (to mag 7), constellations, Milky Way, Messier and bright deep-sky objects, Sun, Moon, planets
* Three themes: dark, light and red night vision
* Time travel (years 623-2999): jump, step, or play forwards and backwards
* Solar and lunar eclipses: list, local visibility, animated close-up, centre-line viewpoint
* Hejri Shamsi calendar: date input, month grid with eclipse marks, Nowruz (سال‌تحویل) moment

## Rebuild

    npm install && python3 build.py

`template.html` holds the page, `app.js` the logic; `build.py` packs them with the data in `../skychart_flask/data`.

## Limits

Dates are shown in the proleptic Gregorian calendar. Far from the present, eclipse times and places
become less certain because the Earth's rotation (delta-T) is only estimated.

GPL-2.0-or-later. Uses astronomy-engine (MIT), jalaali-js (MIT), OpenNGC (CC-BY-SA-4.0).

## Author

Mohammad Kadkhodaei · Version 1.0.0
