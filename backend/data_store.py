"""Laden und Aufbereiten des Gesamtdatensatzes.

Der Datensatz wird beim Start des Backends einmal in einen Pandas-DataFrame
geladen und bleibt danach im Arbeitsspeicher. Alle Endpunkte arbeiten auf
diesem DataFrame und geben nur aggregierte Daten an das Frontend weiter.
"""

from pathlib import Path

import pandas as pd

DATA_PATH = Path(__file__).parent / "data" / "Gesamtdatensatz.csv"
TIMEZONE = "Europe/Zurich"

# Ungefähre Positionen der Messstandorte (WGS84). Die offizielle Datei
# hystreet_locations.json war nicht Teil der Moodle-Daten; die Punkte wurden
# anhand der Strassenabschnitte von Hand gesetzt.
LOCATIONS = {
    331: {"name": "Bahnhofstrasse (Nord)", "short": "Nord", "lat": 47.3762, "lon": 8.5396},
    329: {"name": "Bahnhofstrasse (Mitte)", "short": "Mitte", "lat": 47.3723, "lon": 8.5391},
    330: {"name": "Bahnhofstrasse (Süd)", "short": "Süd", "lat": 47.3689, "lon": 8.5393},
    670: {"name": "Lintheschergasse", "short": "Linthescher", "lat": 47.3766, "lon": 8.5378},
}

WEATHER_LABELS = {
    "clear-day": "Klar (Tag)",
    "clear-night": "Klar (Nacht)",
    "partly-cloudy-day": "Teilweise bewölkt (Tag)",
    "partly-cloudy-night": "Teilweise bewölkt (Nacht)",
    "cloudy": "Bewölkt",
    "fog": "Nebel",
    "rain": "Regen",
    "snow": "Schnee",
    "wind": "Wind",
}

WEEKDAYS = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]

# Tagestypen für den Regenvergleich (Sonntag: Läden geschlossen)
DAYTYPES = ["Mo–Fr", "Samstag", "Sonntag"]

# Wetterlagen, die als «trocken» gelten (Schnee, Nebel und Wind werden ausgelassen)
DRY_WEATHER = ["clear-day", "clear-night", "partly-cloudy-day", "partly-cloudy-night", "cloudy"]
RAIN_WEATHER = "rain"

SEASONS = {12: "Winter", 1: "Winter", 2: "Winter", 3: "Frühling", 4: "Frühling", 5: "Frühling",
           6: "Sommer", 7: "Sommer", 8: "Sommer", 9: "Herbst", 10: "Herbst", 11: "Herbst"}

# Basisspalten, die summiert werden. Aus ihnen werden alle Kennzahlen
# (Durchschnitte und Anteile) berechnet.
SUM_COLUMNS = [
    "total",
    "adult",
    "child",
    "ltr",
    "rtl",
    "adult_ltr",
    "adult_rtl",
    "to_hb",
    "from_hb",
    "age_hours",
    "age_total",
]

# Kennzahlen für die Exploration.
# kind = "mean": Durchschnitt pro gemessener Stunde, kind = "share": Anteil in %.
METRICS = {
    "total": {"label": "Passanten (Ø pro Stunde)", "kind": "mean", "column": "total"},
    "adult": {"label": "Erwachsene (Ø pro Stunde)", "kind": "mean", "column": "adult", "hours": "age_hours"},
    "child": {"label": "Kinder (Ø pro Stunde)", "kind": "mean", "column": "child", "hours": "age_hours"},
    "to_hb": {"label": "Richtung Hauptbahnhof (Ø pro Stunde)", "kind": "mean", "column": "to_hb"},
    "from_hb": {"label": "Weg vom Hauptbahnhof (Ø pro Stunde)", "kind": "mean", "column": "from_hb"},
    "child_share": {"label": "Kinderanteil (%)", "kind": "share", "num": "child", "den": "age_total"},
    "to_hb_share": {"label": "Anteil Richtung Hauptbahnhof (%)", "kind": "share", "num": "to_hb", "den": "total"},
}


def load_data(path: Path = DATA_PATH) -> pd.DataFrame:
    raw = pd.read_csv(path, parse_dates=["timestamp"])

    df = pd.DataFrame(
        {
            "location_id": raw["location_id"],
            "weather": raw["weather_condition"],
            "temperature": raw["temperature"],
            "total": raw["pedestrians_count"],
            "adult": raw["adult_pedestrians_count"],
            "child": raw["child_pedestrians_count"],
            "ltr": raw["ltr_pedestrians_count"],
            "rtl": raw["rtl_pedestrians_count"],
            "adult_ltr": raw["adult_ltr_pedestrians_count"],
            "adult_rtl": raw["adult_rtl_pedestrians_count"],
        }
    )

    # Zeitstempel sind in UTC -> in Lokalzeit umrechnen und Zeitzone entfernen,
    # damit Stunden und Wochentage der Zürcher Ortszeit entsprechen.
    # Daten sind in UTC, CH ist aber 1h (Winter) bzw. 2h (Sommer) voraus.
    # Ohne das wäre z.B. der Feierabend-Peak zur falschen Zeit im Diagramm.
    local = raw["timestamp"].dt.tz_convert(TIMEZONE).dt.tz_localize(None)
    df["time"] = local
    df["date"] = local.dt.normalize()
    df["hour"] = local.dt.hour
    df["weekday"] = local.dt.dayofweek
    df["daytype"] = pd.Categorical(
        df["weekday"].map(lambda w: DAYTYPES[0] if w < 5 else DAYTYPES[w - 4]), categories=DAYTYPES
    )
    df["month"] = local.dt.to_period("M")

    # Die Bedeutung von ltr/rtl ist je Standort verschieden
    # (Mitte und Lintheschergasse: ltr = Richtung Hauptbahnhof,
    #  Nord und Süd: ltr = Richtung Bürkliplatz). Wir vereinheitlichen das
    # zu "Richtung Hauptbahnhof" und "weg vom Hauptbahnhof".
    ltr_is_hb = raw["ltr_label"].eq("Hauptbahnhof")
    df["to_hb"] = df["ltr"].where(ltr_is_hb, df["rtl"])
    df["from_hb"] = df["rtl"].where(ltr_is_hb, df["ltr"])

    # Stunden mit 0 Passanten sind Messausfälle bzw. Zeiten vor der
    # Inbetriebnahme (Lintheschergasse erst ab 14.03.2024). Sie werden
    # entfernt, damit sie Durchschnitte und Anteile nicht verfälschen.
    df = df[df["total"] > 0].reset_index(drop=True)

    # Bahnhofstrasse (Süd) hat bis Anfang März 2022 alle Passanten als Kinder
    # gezählt (Erwachsene = 0). Für diese Stunden ist die Altersaufteilung
    # unbrauchbar: Werte auf NaN setzen, die Gesamtzahl bleibt erhalten.
    age_invalid = (df["adult"] == 0) & (df["child"] > 0)
    df.loc[age_invalid, ["adult", "child", "adult_ltr", "adult_rtl"]] = float("nan")
    df["age_hours"] = (~age_invalid).astype(int)
    df["age_total"] = df["adult"] + df["child"]

    df["location_id"] = df["location_id"].astype("category")
    df["weather"] = df["weather"].astype("category")
    return df


def filter_data(
    df: pd.DataFrame,
    start: str | None = None,
    end: str | None = None,
    location_ids: list[int] | None = None,
    weather: list[str] | None = None,
    daytype: str = "all",
) -> pd.DataFrame:
    """Filtert nach Zeitraum (inklusive Enddatum), Standorten, Wetter und Tagestyp."""
    mask = pd.Series(True, index=df.index)
    if start:
        mask &= df["date"] >= pd.Timestamp(start)
    if end:
        mask &= df["date"] <= pd.Timestamp(end)
    if location_ids:
        mask &= df["location_id"].isin(location_ids)
    if weather:
        mask &= df["weather"].isin(weather)
    if daytype == "workday":
        mask &= df["weekday"] < 5
    elif daytype == "saturday":
        mask &= df["weekday"] == 5
    elif daytype == "sunday":
        mask &= df["weekday"] == 6
    elif daytype == "weekend":
        mask &= df["weekday"] >= 5
    return df[mask]


def aggregate(df: pd.DataFrame, by: list[str], metric: str) -> pd.DataFrame:
    """Gruppiert und berechnet die gewünschte Kennzahl als Spalte 'value'."""
    spec = METRICS[metric]
    grouped = df.groupby(by, observed=True)
    sums = grouped[SUM_COLUMNS].sum()
    sums["hours"] = grouped.size()
    if spec["kind"] == "mean":
        hours = sums[spec["hours"]] if "hours" in spec else sums["hours"]
        sums["value"] = sums[spec["column"]] / hours.where(hours > 0)
    else:
        sums["value"] = 100 * sums[spec["num"]] / sums[spec["den"]].where(sums[spec["den"]] > 0)
    # Gruppen ohne gültige Werte (z.B. Kinderanteil Süd vor März 2022) weglassen
    return sums.reset_index().dropna(subset=["value"])


def match_rain_hours(df: pd.DataFrame) -> pd.DataFrame:
    """Vergleicht jede Regenstunde mit trockenen Stunden unter gleichen Bedingungen.

    Für jede Regenstunde wird als Erwartungswert («expected») der Durchschnitt aller
    trockenen Stunden am selben Standort, im selben Monat, am selben Tagestyp
    (Mo–Fr / Samstag / Sonntag) und zur selben Uhrzeit verwendet. So vergleichen wir
    z.B. einen verregneten Samstag um 15 Uhr im Mai 2024 mit trockenen Samstagen um
    15 Uhr im Mai 2024 – und nicht mit einem Sommerabend. Regenstunden ohne passende
    trockene Vergleichsstunden werden weggelassen.
    """
    # Kern der Fokusfrage: nur Gleiches mit Gleichem vergleichen.
    # Also z.B. Regen-Sa 15 Uhr im Mai vs. trockene Sa 15 Uhr im selben Mai.
    keys = ["location_id", "month", "daytype", "hour"]
    dry = df[df["weather"].isin(DRY_WEATHER)]
    rain = df[df["weather"] == RAIN_WEATHER]
    expected = dry.groupby(keys, observed=True)["total"].mean().rename("expected")
    matched = rain.join(expected, on=keys).dropna(subset=["expected"])
    return matched[keys + ["date", "total", "expected"]]


def rain_effect(matched: pd.DataFrame, by: list[str]) -> pd.DataFrame:
    """Regeneffekt in % = (Passanten bei Regen / erwartete Passanten bei Trockenheit) - 1."""
    # Effekt in %: -20 heisst 20% weniger Leute als bei trockenem Wetter.
    # Achtung: bei wenig Regenstunden unsicher, siehe Lintheschergasse am So (+40%).
    g = matched.groupby(by, observed=True)
    out = g[["total", "expected"]].sum()
    out["rain_hours"] = g.size()
    out["rain_mean"] = out["total"] / out["rain_hours"]
    out["dry_mean"] = out["expected"] / out["rain_hours"]
    out["effect"] = 100 * (out["total"] / out["expected"] - 1)
    return out.reset_index()
