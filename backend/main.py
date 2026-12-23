"""FastAPI-Backend: «Regeneffekt an der Bahnhofstrasse Zürich».

Start (im Ordner backend/):  uvicorn main:app --reload
API-Dokumentation:           http://localhost:8000/docs

API-Design (vgl. Lektion 11):
* Pfadparameter bezeichnen Ressourcen, z.B. /api/locations/331
* Queryparameter sind Optionen/Filter, z.B. ?start=2024-01-01&daytype=saturday
* Alle Parameter werden über Type-Hints validiert (FastAPI antwortet sonst mit 422).
"""

import os
from contextlib import asynccontextmanager
from datetime import date
from typing import Annotated, Literal

import pandas as pd
from fastapi import FastAPI, HTTPException, Path, Query, Request
from fastapi.middleware.cors import CORSMiddleware

import charts
from data_store import (
    LOCATIONS,
    METRICS,
    SEASONS,
    WEATHER_LABELS,
    WEEKDAYS,
    aggregate,
    filter_data,
    load_data,
    match_rain_hours,
    rain_effect,
)

MAX_HOURLY_DAYS = 62  # Stundenwerte nur für kurze Zeiträume -> nie zu viele Daten an das Frontend
RELIABLE_RAIN_HOURS = 200  # weniger Regenstunden -> Ergebnis als unsicher markieren

# Erlaubte Frontend-Adressen für CORS, per Umgebungsvariable anpassbar (vgl. Lektion 12)
ALLOWED_ORIGINS = os.environ.get("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")

STATE: dict[str, pd.DataFrame] = {}


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Gesamtdatensatz einmal beim Start in den Arbeitsspeicher laden (keine Datenbank)
    # CSV nur 1x beim Start laden, danach liegt alles im RAM.
    # Sonst müsste bei jeder Anfrage die 25-MB-Datei neu gelesen werden -> mega langsam.
    df = load_data()
    STATE["df"] = df
    # Der Regenvergleich ist rechenintensiv und ändert sich nie -> einmal vorberechnen
    STATE["rain"] = match_rain_hours(df)
    yield
    STATE.clear()


app = FastAPI(
    title="Regeneffekt Bahnhofstrasse API",
    description="Passantenfrequenzen der Stadt Zürich (hystreet, seit 2021) – aggregiert für die Web-App.",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS: Der Browser darf die API nur von den erlaubten Frontend-Adressen aus aufrufen
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.middleware("http")
async def cache_headers(request: Request, call_next):
    """Die Daten ändern sich während der Laufzeit nicht: Browser darf Antworten 1 h cachen."""
    response = await call_next(request)
    if request.url.path.startswith("/api/") and response.status_code == 200:
        response.headers["Cache-Control"] = "public, max-age=3600"
    return response


# ---------------------------------------------------------------------------
# Typen und Hilfsfunktionen für Parameter
# ---------------------------------------------------------------------------

Daytype = Literal["all", "workday", "saturday", "sunday", "weekend"]
Metric = Literal["total", "adult", "child", "to_hb", "from_hb", "child_share", "to_hb_share"]
Aggregation = Literal["hour", "day", "week", "month"]

StartQ = Annotated[date | None, Query(description="Startdatum (JJJJ-MM-TT)")]
EndQ = Annotated[date | None, Query(description="Enddatum inklusive (JJJJ-MM-TT)")]
LocationsQ = Annotated[str | None, Query(description="Standort-IDs, kommagetrennt, z.B. 329,331")]
WeatherQ = Annotated[str | None, Query(description="Wetterlagen, kommagetrennt, z.B. rain,cloudy")]


def df() -> pd.DataFrame:
    return STATE["df"]


def check_range(start: date | None, end: date | None) -> tuple[str | None, str | None]:
    if start and end and start > end:
        raise HTTPException(422, "Das Startdatum liegt nach dem Enddatum.")
    return (start.isoformat() if start else None, end.isoformat() if end else None)


def parse_locations(locations: str | None) -> list[int]:
    if not locations:
        return list(LOCATIONS)
    try:
        ids = [int(x) for x in locations.split(",") if x.strip()]
    except ValueError:
        raise HTTPException(422, "Parameter 'locations' muss eine kommagetrennte Liste von Zahlen sein.")
    unknown = [i for i in ids if i not in LOCATIONS]
    if unknown:
        raise HTTPException(422, f"Unbekannte Standort-ID(s): {unknown}")
    return ids


def parse_weather(weather: str | None) -> list[str] | None:
    if not weather:
        return None
    values = [w for w in weather.split(",") if w]
    unknown = [w for w in values if w not in WEATHER_LABELS]
    if unknown:
        raise HTTPException(422, f"Unbekannte Wetterlage(n): {unknown}")
    return values


def check_location(location_id: int) -> int:
    """Unbekannte Ressource -> 404 (REST-Konvention)."""
    if location_id not in LOCATIONS:
        raise HTTPException(404, f"Standort {location_id} gibt es nicht. Gültig: {list(LOCATIONS)}")
    return location_id


def require_rows(data: pd.DataFrame) -> pd.DataFrame:
    if data.empty:
        raise HTTPException(404, "Für diese Auswahl gibt es keine Messwerte.")
    return data


def with_location_names(data: pd.DataFrame) -> pd.DataFrame:
    ids = data["location_id"].astype(int)
    return data.assign(
        location=ids.map(lambda i: LOCATIONS[i]["short"]),
        location_name=ids.map(lambda i: LOCATIONS[i]["name"]),
    )


def records(data: pd.DataFrame) -> list[dict]:
    """DataFrame -> JSON-Liste (Datumswerte als ISO-String, NaN als null)."""
    out = data.copy()
    for col in out.columns:
        if pd.api.types.is_datetime64_any_dtype(out[col]):
            out[col] = out[col].dt.strftime("%Y-%m-%dT%H:%M:%S")
    return out.astype(object).where(out.notna(), None).to_dict(orient="records")


# ---------------------------------------------------------------------------
# Metadaten und Standorte
# ---------------------------------------------------------------------------


@app.get("/api/meta", tags=["Metadaten"])
def get_meta():
    """Zeitraum, Kennzahlen und Wetterlagen für Auswahlfelder im Frontend."""
    data = df()
    return {
        "start": data["date"].min().date().isoformat(),
        "end": data["date"].max().date().isoformat(),
        "rows": len(data),
        "metrics": [{"id": k, "label": v["label"]} for k, v in METRICS.items()],
        "weather": [{"id": k, "label": v} for k, v in WEATHER_LABELS.items()],
    }


@app.get("/api/locations", tags=["Standorte"])
def list_locations():
    """Alle Messstandorte mit Koordinaten und Messzeitraum."""
    data = df()
    span = data.groupby("location_id", observed=True)["date"].agg(["min", "max"])
    return [
        {
            "id": loc_id,
            **info,
            "start": span.loc[loc_id, "min"].date().isoformat(),
            "end": span.loc[loc_id, "max"].date().isoformat(),
        }
        for loc_id, info in LOCATIONS.items()
    ]


@app.get("/api/locations/{location_id}", tags=["Standorte"])
def get_location(location_id: Annotated[int, Path(description="Standort-ID, z.B. 331")]):
    """Ein Standort mit Kennzahlen über den ganzen Messzeitraum."""
    check_location(location_id)
    data = df()[df()["location_id"] == location_id]
    rain = data[data["weather"] == "rain"]
    return {
        "id": location_id,
        **LOCATIONS[location_id],
        "measured_hours": len(data),
        "mean_per_hour": round(data["total"].mean(), 1),
        "rain_share": round(100 * len(rain) / len(data), 1),
        "busiest_hour": int(data.groupby("hour")["total"].mean().idxmax()),
    }


# ---------------------------------------------------------------------------
# Fokusfrage: Regeneffekt (Variante 1 – Backend schickt Spec inkl. Daten)
# ---------------------------------------------------------------------------


@app.get("/api/rain-effect", tags=["Fokusfrage"])
def get_rain_effect(
    start: StartQ = None,
    end: EndQ = None,
    hour_from: Annotated[int, Query(ge=0, le=23, description="erste Stunde (inklusive)")] = 10,
    hour_to: Annotated[int, Query(ge=1, le=24, description="letzte Stunde (exklusive)")] = 19,
):
    """Wo bricht die Passantenzahl bei Regen am stärksten ein?

    Für jeden Standort und Tagestyp: Passanten in Regenstunden im Vergleich zu trockenen
    Stunden am selben Ort, im selben Monat, am selben Tagestyp und zur selben Uhrzeit.
    """
    if hour_from >= hour_to:
        raise HTTPException(422, "hour_from muss kleiner als hour_to sein.")
    s, e = check_range(start, end)
    m = STATE["rain"]
    mask = m["hour"].between(hour_from, hour_to - 1)
    if s:
        mask &= m["date"] >= pd.Timestamp(s)
    if e:
        mask &= m["date"] <= pd.Timestamp(e)
    matched = require_rows(m[mask])

    by_daytype = with_location_names(rain_effect(matched, ["location_id", "daytype"]))
    by_daytype["daytype"] = by_daytype["daytype"].astype(str)
    by_daytype["reliable"] = by_daytype["rain_hours"] >= RELIABLE_RAIN_HOURS

    seasons = matched.assign(season=matched["month"].dt.month.map(SEASONS))
    by_season = with_location_names(rain_effect(seasons, ["location_id", "season"]))

    cols = ["location_id", "location", "location_name", "daytype", "effect", "rain_mean", "dry_mean", "rain_hours", "reliable"]
    return {
        "hours": [hour_from, hour_to],
        "rain_hours": int(len(matched)),
        "table": records(by_daytype[cols].round({"effect": 1, "rain_mean": 1, "dry_mean": 1})),
        "charts": {
            "by_daytype": charts.rain_effect_bars(by_daytype[cols]),
            "by_season": charts.rain_effect_seasons(
                by_season[["location", "location_name", "season", "effect", "rain_hours"]]
            ),
        },
    }


@app.get("/api/locations/{location_id}/rain-profile", tags=["Fokusfrage"])
def get_rain_profile(
    location_id: Annotated[int, Path(description="Standort-ID, z.B. 331")],
    start: StartQ = None,
    end: EndQ = None,
    daytype: Daytype = "saturday",
):
    """Tagesgang eines Standorts: Passanten bei Regen vs. trockene Vergleichsstunden."""
    check_location(location_id)
    s, e = check_range(start, end)
    m = STATE["rain"]
    m = m[m["location_id"] == location_id]
    # Tagestyp-Filter über das gemeinsame Filter-Helferlein (braucht die Spalte weekday)
    m = m.assign(weekday=m["date"].dt.dayofweek)
    m = require_rows(filter_data(m, s, e, daytype=daytype))
    profile = rain_effect(m, ["hour"])
    return {
        "location": LOCATIONS[location_id]["name"],
        "chart": charts.rain_profile(profile[["hour", "rain_mean", "dry_mean", "rain_hours"]], LOCATIONS[location_id]["name"]),
    }


# ---------------------------------------------------------------------------
# Exploration (Variante 3 – Spec einmal laden, danach nur Daten)
# ---------------------------------------------------------------------------


@app.get("/api/charts/{chart_name}", tags=["Exploration"])
def get_chart_template(chart_name: Literal["timeseries", "profile", "heatmap", "weather"]):
    """Vega-Lite-Spezifikation ohne Daten (benannte Datenquelle «table»)."""
    return charts.TEMPLATES[chart_name]()


@app.get("/api/stats/locations", tags=["Exploration"])
def get_location_stats(
    start: StartQ = None,
    end: EndQ = None,
    metric: Metric = "total",
    weather: WeatherQ = None,
    daytype: Daytype = "all",
):
    """Gewählte Kennzahl pro Standort (für die Karte)."""
    s, e = check_range(start, end)
    data = filter_data(df(), s, e, None, parse_weather(weather), daytype)
    if data.empty:
        return []
    stats = with_location_names(aggregate(data, ["location_id"], metric))
    return records(stats[["location_id", "location", "value", "hours"]].round({"value": 2}))


@app.get("/api/stats/timeseries", tags=["Exploration"])
def get_timeseries(
    locations: LocationsQ = None,
    start: StartQ = None,
    end: EndQ = None,
    agg: Aggregation = "week",
    metric: Metric = "total",
    weather: WeatherQ = None,
    daytype: Daytype = "all",
):
    """Zeitreihe der Kennzahl je Standort, aggregiert nach Stunde/Tag/Woche/Monat."""
    s, e = check_range(start, end)
    data = require_rows(filter_data(df(), s, e, parse_locations(locations), parse_weather(weather), daytype))
    if agg == "hour" and (data["date"].max() - data["date"].min()).days > MAX_HOURLY_DAYS:
        raise HTTPException(422, f"Stundenwerte gibt es nur für Zeiträume bis {MAX_HOURLY_DAYS} Tage.")
    freq = {"hour": "h", "day": "D", "week": "W", "month": "M"}[agg]
    data = data.assign(period=data["time"].dt.to_period(freq).dt.start_time)
    series = with_location_names(aggregate(data, ["location_id", "period"], metric))
    return records(series[["location", "period", "value", "hours"]].round({"value": 2}))


@app.get("/api/stats/daily-profile", tags=["Exploration"])
def get_daily_profile(
    locations: LocationsQ = None,
    start: StartQ = None,
    end: EndQ = None,
    metric: Metric = "total",
    weather: WeatherQ = None,
    daytype: Daytype = "all",
):
    """Durchschnittlicher Tagesgang (Stunde 0–23) je Standort."""
    s, e = check_range(start, end)
    data = require_rows(filter_data(df(), s, e, parse_locations(locations), parse_weather(weather), daytype))
    profile = with_location_names(aggregate(data, ["location_id", "hour"], metric))
    return records(profile[["location", "hour", "value"]].round({"value": 2}))


@app.get("/api/locations/{location_id}/heatmap", tags=["Exploration"])
def get_heatmap(
    location_id: Annotated[int, Path(description="Standort-ID, z.B. 331")],
    start: StartQ = None,
    end: EndQ = None,
    metric: Metric = "total",
    weather: WeatherQ = None,
):
    """Kennzahl nach Wochentag und Stunde für einen Standort."""
    check_location(location_id)
    s, e = check_range(start, end)
    data = require_rows(filter_data(df(), s, e, [location_id], parse_weather(weather)))
    heat = aggregate(data, ["weekday", "hour"], metric)
    heat["weekday_name"] = heat["weekday"].map(lambda i: WEEKDAYS[i])
    return records(heat[["weekday_name", "hour", "value"]].round({"value": 2}))


@app.get("/api/stats/by-weather", tags=["Exploration"])
def get_by_weather(
    locations: LocationsQ = None,
    start: StartQ = None,
    end: EndQ = None,
    metric: Metric = "total",
    daytype: Daytype = "all",
):
    """Kennzahl je Wetterlage und Standort (Kombinationen mit < 10 Stunden ausgeblendet)."""
    s, e = check_range(start, end)
    data = require_rows(filter_data(df(), s, e, parse_locations(locations), None, daytype))
    result = with_location_names(aggregate(data, ["location_id", "weather"], metric))
    result = result[result["hours"] >= 10]
    result["weather_label"] = result["weather"].map(WEATHER_LABELS)
    return records(result[["location", "weather_label", "value", "hours"]].round({"value": 2}))
