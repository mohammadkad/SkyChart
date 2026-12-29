# SkyChart HTML ✦

A planetarium in a single HTML file, with time travel, solar and lunar eclipses, and the Hejri Shamsi (هجری شمسی) calendar. No server, no installation, and it works offline.

**Version 1.0.0** · Author: Mohammad Kadkhodaei

## Quick start

Download `skychart.html` and open it in a modern browser.

With GitHub Pages enabled for this repository, it can also be used online at `https://mohammadkad.github.io/SkyChart/skychart.html`.

| Dark | Light | Night |
|---|---|---|
| ![Dark theme](docs/dark.png) | ![Light theme](docs/light.png) | ![Night vision theme](docs/night.png) |

## Capabilities

### Sky chart
* About 15,500 stars down to magnitude 7, in their natural colours (Dark theme), with proper motion
* 592 deep-sky objects: Messier objects and others of magnitude 10 or brighter
* Constellation lines, names and boundaries, the Milky Way, ecliptic and Alt-Az grid
* Sun, Moon (with phase) and the planets Mercury to Neptune, with altitude, azimuth, rise and set
* Drag to look around, zoom with the wheel or a pinch, tap an object to identify it

### Time travel (سفر در زمان)
* Any date from year 623 to 2999, entered as Gregorian or Hejri Shamsi
* Steps of 1 hour, 1 day, 1 Shamsi month, 1 year or 100 years
* Play forwards or backwards, from real time up to 100 years per second

### Eclipses (گرفتگی)
* Solar and lunar eclipse lists, earlier or later than the chosen date
* Visibility and local times for your location, with an optional "visible here" filter
* Close-up view of the Sun and Moon, or of the Moon in Earth's shadow, with a slider around maximum
* For total and annular solar eclipses with a centre line: jump to the point of greatest eclipse

### Hejri Shamsi calendar (گاهشمار هجری شمسی)
* Date and weekday in Persian
* Month view with Fridays highlighted and eclipse days marked
* Exact moment of Nowruz (سال‌تحویل) in Tehran time

### Place and display
* City list (Iran and world cities), manual coordinates or device location
* Time zones with their historical rules, as provided by the browser
* Three themes: Dark, Light and Night (red, to protect dark adaptation)
* Layout adapts to phone screens

## Limits

### Content
* Stars fainter than magnitude 7 are not included
* No comets, asteroids, satellites, Pluto or planetary moons
* No name search, image export or telescope control
* One view type: horizon (Alt-Az) with stereographic projection
* The interface is in English, with Persian dates and labels

### Accuracy
* This is for learning and observation planning, not for professional astrometry or navigation
* Star and planet positions on the chart do not include atmospheric refraction, so objects near the horizon appear slightly lower than in the real sky
* Far from the present, eclipse times and visibility become less certain, because changes in Earth's rotation (ΔT) can only be estimated
* Proper motion is applied as a straight-line approximation, which degrades over many centuries
* Sun, Moon and planets are drawn with a minimum size, so they look bigger than real when zoomed out

### Calendar
* Gregorian dates before 1582 are proleptic (the Gregorian rules extended backwards), not Julian
* The Shamsi calendar was adopted in 1925; earlier dates are a backward extension of it
* Religious (lunar Hijri) dates are not included

### Browser
* "My location" may be blocked when the page is opened as a local file
* Pop-up menus and date pickers are drawn by the device and may not turn red in Night theme

## Testing

Checked in headless Chromium:
* Shamsi conversion agrees with the browser's built-in Persian calendar on every day from 1925 to 2089
* The 1999 and 2026 solar eclipses fall on the correct dates

Other browsers and real phones have not been tested.

## Build from source

Needs Python 3 with NumPy, and Node.js.

```
pip install numpy
npm install
python3 build.py
```

| File | Purpose |
|---|---|
| `skychart.html` | the finished application |
| `template.html` | page layout and styles |
| `app.js` | sky drawing, time travel, eclipses, calendar, themes |
| `build.py` | packs data and libraries into `skychart.html` |
| `data/` | compact star, deep-sky, constellation and Milky Way data |
| `build_data.py` | regenerates `data/` from a [skychart](https://github.com/pchev/skychart) checkout |

## Credits and license

* [Cartes du Ciel / SkyChart](https://github.com/pchev/skychart) by Patrick Chevalley: sky data and origin of the project
* [skychart-flask](https://github.com/mohammadkad/skychart-flask): the Python version this grew from
* [astronomy-engine](https://github.com/cosinekitty/astronomy) by Don Cross (MIT)
* [jalaali-js](https://github.com/jalaali/jalaali-js) (MIT)
* [OpenNGC](https://github.com/mattiaverga/OpenNGC) by Mattia Verga (CC-BY-SA-4.0)

Licensed under GPL-2.0-or-later. See `LICENSE` and `NOTICE`.

## Author + Claude

Mohammad Kadkhodaei
