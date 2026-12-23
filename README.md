# Regeneffekt an der Bahnhofstrasse Zürich

Projektarbeit im Modul **3050 Webprogrammierung und interaktive Datenvisualisierung** (FHNW, HS 26).

**Gruppe:** Marvin Müller, Gabor Kölz

Die Web-Applikation untersucht, wie stark Regen die Passantenfrequenzen an der Zürcher Bahnhofstrasse senkt, und
macht den Gesamtdatensatz (stündliche Laserscanner-Zählungen seit 2021) für die eigene Erkundung zugänglich.

## Fokusfrage

> **Wo (an welchem Standort) bricht die Zahl der Passanten bei Regen im Vergleich zu trockenem Wetter am stärksten
> ein, und unterscheidet sich das zwischen Werktagen, Samstagen und Sonntagen?**

Die Frage folgt dem Fragemuster der Aufgabenstellung: *Differenz (Anteil) von Fussgängerzählungen an verschiedenen
Orten zu einem aggregierten Zeitpunkt* (Regenstunden gegenüber trockenen Stunden, nach Tagestyp).

### Antwort (ganzer Zeitraum, 10–19 Uhr)

| Standort | Mo–Fr | Samstag | Sonntag |
|---|---:|---:|---:|
| Bahnhofstrasse (Nord) | −15 % | **−14 %** | −27 % |
| Bahnhofstrasse (Mitte) | −14 % | −18 % | −27 % |
| Bahnhofstrasse (Süd) | −17 % | **−27 %** | −31 % |
| Lintheschergasse | −19 % | (−19 %)* | (+40 %)* |

\* weniger als 200 Regenstunden, da erst seit März 2024 gemessen wird. Unsicher. Die +40 % am Sonntag (131 Regenstunden)
entstehen durch wenige sehr belebte Sonntage (01.12., 08.12. und 22.12.2024, 21.04.2024). Ohne diese vier Tage sind es
−15 % (116 Regenstunden), und der Median des Verhältnisses Regen ÷ Vergleich je Regenstunde liegt bei 0.86. Warum diese
Sonntage so belebt waren (z.B. Sonntagsverkäufe im Advent, ein Anlass), ist nur eine Vermutung.

- Am **stärksten** bricht die Frequenz an der **Bahnhofstrasse Süd** ein, vor allem am Samstag (−27 %). Dort sind
  viele Leute zum Flanieren und Einkaufen unterwegs, und auf diesen Besuch verzichten sie bei Regen eher.
- Am **wenigsten** betroffen ist die **Bahnhofstrasse Nord** (Samstag −14 %). Sie liegt direkt beim Hauptbahnhof,
  viele Wege dort sind Pendel- und Umsteigewege, die man auch bei Regen macht.
- An **Sonntagen** (Läden geschlossen, Freizeitverkehr) ist der Rückgang an den drei Bahnhofstrasse-Standorten am
  grössten (−27 bis −31 %). Für die Lintheschergasse ist der Sonntagswert unsicher (siehe Fussnote).
- Im **Sommer** ist der Effekt überall am kleinsten. An den drei Bahnhofstrasse-Standorten ist er im Winter am grössten.

### Methode

Ein einfacher Vergleich «Ø bei Regen» gegen «Ø bei trockenem Wetter» wäre verzerrt, weil es z.B. im Winter und
nachts anders regnet als im Sommer und tagsüber. Darum wird **jede Regenstunde mit trockenen Stunden unter gleichen
Bedingungen verglichen**: gleicher Standort, gleicher Monat, gleicher Tagestyp (Mo–Fr, Samstag, Sonntag) und gleiche
Uhrzeit.

```
Regeneffekt = Σ Passanten in Regenstunden / Σ Vergleichswerte (trocken) − 1
```

Als «trocken» gelten die Wetterlagen klar, teilweise bewölkt und bewölkt. Schnee, Nebel und Wind bleiben aussen vor.
Umgesetzt ist das in `backend/data_store.py` (`match_rain_hours`, `rain_effect`).

### Visualisierungen der Fokusfrage

1. **Karte** (React-Leaflet): Farbe = Regeneffekt, Kreisgrösse = Ø Passanten bei trockenem Wetter. Mit dem
   Umschalter Mo–Fr / Samstag / Sonntag wechselt der Tagestyp. Ein Klick auf einen Standort zeigt dessen Tagesgang.
2. **Gruppiertes Balkendiagramm**: Regeneffekt je Standort und Tagestyp, unsichere Werte sind blass dargestellt.
3. **Tagesgang an Regentagen**: Ø Passanten pro Stunde bei Regen und in den trockenen Vergleichsstunden.
4. **Heatmap nach Jahreszeit**: Ist der Effekt im Sommer anders als im Winter?

Zeitraum (Schnellwahl oder Datum) und Tageszeit (Schieberegler) lassen sich frei wählen.

## Exploration

Im Tab *Exploration* lässt sich der Gesamtdatensatz frei erkunden:

- **Filter**: Standorte, Zeitraum, Kennzahl (Passanten, Erwachsene, Kinder, Richtung Hauptbahnhof, Kinderanteil …),
  Tagestyp und Wetterlage.
- **Webkarte**: Kreisgrösse = gewählte Kennzahl. Ein Klick wählt einen Standort an oder ab.
- **Diagramme**: Zeitreihe (Stunde/Tag/Woche/Monat, Zoom mit Mausrad), Tagesgang, Heatmap Wochentag × Stunde und
  Kennzahl nach Wetterlage.

## Architektur

```
project_webdev/
├── backend/                  FastAPI + Pandas + Altair
│   ├── main.py               API-Endpunkte, CORS, HTTP-Header
│   ├── data_store.py         Laden, Bereinigen, Filtern, Aggregieren, Regenvergleich
│   ├── charts.py             Altair-Diagramme (Vega-Lite-Specs)
│   ├── requirements.txt      pip-Abhängigkeiten
│   ├── environment.yml       conda-Umgebung
│   └── data/Gesamtdatensatz.csv
├── frontend/                 React (Vite) + MUI + react-vega + React-Leaflet
│   └── src/
│       ├── App.jsx           Layout, Navigation, gemeinsame Daten (Props)
│       ├── api.js            fetch-Hilfsfunktionen
│       ├── useApi.js         Hook: useEffect + fetch, Lade- und Fehlerzustand
│       └── components/
│           ├── Header.jsx, LocationMap.jsx, VegaChart.jsx, DataChart.jsx, AboutView.jsx
│           ├── focus/        FocusView, FocusControls
│           └── explore/      ExploreView, FilterPanel
└── .vscode/launch.json       Debug-Konfiguration für FastAPI
```

### Datenfluss

- Beim Start lädt das Backend den **Gesamtdatensatz** einmal in einen **Pandas-DataFrame** (keine Datenbank) und
  berechnet den Regenvergleich vor.
- Das Frontend schickt nur Filter als Parameter. Das Backend filtert und aggregiert und schickt nur kleine
  Ergebnistabellen zurück (meist einige hundert Zeilen). Stundenwerte gibt es nur für Zeiträume bis 62 Tage.
- **Diagramme**, zwei Varianten aus Lektion 12:
  - *Variante 1 (Fokusfrage)*: Das Backend erzeugt mit Altair die komplette Vega-Lite-Spec inklusive Daten, das
    Frontend stellt sie mit `<VegaEmbed>` aus `react-vega` dar (`VegaChart.jsx`).
  - *Variante 3 (Exploration)*: Die Spec ohne Daten (benannte Datenquelle `table`) wird einmal über
    `/api/charts/{name}` geladen. Neue Daten setzt das Frontend über die View-API ein
    (`view.data('table', rows)`), ohne das Diagramm neu aufzubauen (`DataChart.jsx`).
- Diagramme werden nur für den sichtbaren Tab geladen, Antworten veralteter Anfragen werden ignoriert (`ignore`-Flag in `useApi`).

### API-Endpunkte

Pfadparameter bezeichnen **Ressourcen** (ein Standort), Queryparameter sind **Filter/Optionen** (Lektion 11). Alle
Parameter werden über Type-Hints validiert. Bei falschen Werten antwortet die API mit 422, bei unbekannten Standorten
mit 404. Interaktive Dokumentation: <http://localhost:8000/docs>

| Methode & Pfad | Zweck | Queryparameter |
|---|---|---|
| `GET /api/meta` | Zeitraum, Kennzahlen, Wetterlagen | – |
| `GET /api/locations` | alle Standorte (Koordinaten, Messzeitraum) | – |
| `GET /api/locations/{id}` | ein Standort mit Kennzahlen | – |
| `GET /api/rain-effect` | **Fokusfrage**: Regeneffekt je Standort/Tagestyp + 2 Diagramme | `start`, `end`, `hour_from`, `hour_to` |
| `GET /api/locations/{id}/rain-profile` | **Fokusfrage**: Tagesgang Regen vs. trocken | `start`, `end`, `daytype` |
| `GET /api/charts/{name}` | Diagramm-Vorlage ohne Daten (`timeseries`, `profile`, `heatmap`, `weather`) | – |
| `GET /api/stats/locations` | Kennzahl je Standort (Karte) | `start`, `end`, `metric`, `weather`, `daytype` |
| `GET /api/stats/timeseries` | Zeitreihe | `locations`, `start`, `end`, `agg`, `metric`, `weather`, `daytype` |
| `GET /api/stats/daily-profile` | Tagesgang | `locations`, `start`, `end`, `metric`, `weather`, `daytype` |
| `GET /api/locations/{id}/heatmap` | Wochentag × Stunde | `start`, `end`, `metric`, `weather` |
| `GET /api/stats/by-weather` | Kennzahl je Wetterlage | `locations`, `start`, `end`, `metric`, `daytype` |

Beispiele: `/api/rain-effect?start=2024-01-01&end=2024-12-31&hour_from=10&hour_to=19`,
`/api/stats/timeseries?locations=329,331&agg=month&metric=child_share`

**HTTP-Header:** Die CORS-Middleware erlaubt nur das Frontend (`http://localhost:5173`, per Umgebungsvariable
`ALLOWED_ORIGINS` änderbar). Erfolgreiche Antworten tragen `Cache-Control: public, max-age=3600`, weil sich die Daten
zur Laufzeit nicht ändern. `Content-Type: application/json` setzt FastAPI automatisch. Testen mit:

```bash
curl -v -H "Origin: http://localhost:5173" "http://localhost:8000/api/locations"
```

## Datenaufbereitung

- Zeitstempel von UTC in Zürcher Ortszeit umgerechnet.
- Stunden mit 0 Passanten gelten als Messausfall (z.B. Bahnhofstrasse Nord im Okt./Nov. 2022 und Mai–Aug. 2023) bzw.
  als Zeit vor der Inbetriebnahme (Lintheschergasse erst ab 14.03.2024). Sie werden entfernt.
- «ltr»/«rtl» bedeuten je Standort etwas anderes (Mitte und Lintheschergasse: ltr = Richtung Hauptbahnhof; Nord und
  Süd: ltr = Richtung Bürkliplatz). Die Werte werden zu «Richtung Hauptbahnhof» und «weg vom Hauptbahnhof»
  vereinheitlicht.
- Bahnhofstrasse Süd zählte bis Anfang März 2022 alle Personen als Kinder. Dort wird die Aufteilung
  Erwachsene/Kinder nicht verwendet.
- Die Koordinaten der Standorte sind ungefähr gesetzt (`hystreet_locations.json` war nicht Teil der Daten).

## Installation und Start

Voraussetzungen: **Python 3.11+** (conda oder venv) und **Node.js 20+**.

### 0. Repository klonen

```bash
git clone https://github.com/gaborkoelz-netizen/project_webdev.git
cd project_webdev
```

Der Gesamtdatensatz liegt bereits im Repository unter `backend/data/Gesamtdatensatz.csv`.

### 1. Backend starten

Mit **conda**:

```bash
cd backend
conda env create -f environment.yml
conda activate regeneffekt
uvicorn main:app --reload
```

oder mit **pip/venv**:

```bash
cd backend
python -m venv .venv
# Windows:      .venv\Scripts\activate
# macOS/Linux:  source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload
```

Das Backend läuft auf <http://localhost:8000> (API-Doku unter `/docs`). Das Laden des Datensatzes dauert beim Start
einige Sekunden.

**Debuggen in VSCode:** Ordner `project_webdev` in VSCode öffnen, Python-Interpreter der Umgebung wählen, unter
*Ausführen und Debuggen* die Konfiguration **«FastAPI Backend»** starten (F5) und Breakpoints in `main.py` setzen.

### 2. Frontend starten (zweites Terminal)

```bash
cd frontend
npm install
npm run dev
```

Die App läuft dann auf <http://localhost:5173>. Vite leitet Anfragen an `/api` an das Backend auf Port 8000 weiter,
beide Prozesse müssen also laufen.

## Datenquelle

[Open Data Zürich: Passantenfrequenzen an der Bahnhofstrasse – Stundenwerte](https://data.stadt-zuerich.ch/dataset/hystreet_fussgaengerfrequenzen)
(Stadtentwicklung Zürich, hystreet.com), Lizenz CC BY. Hintergrundkarte © OpenStreetMap-Mitwirkende.

## Einsatz von generativer KI

Bei der Umsetzung wurde Claude (Anthropic) als Assistenz für Datenanalyse, Code und Dokumentation verwendet.
