"""Altair-Diagramme.

Zwei Arten, wie das Frontend Diagramme bekommt (vgl. Lektion 12, «Vega-Visualisierung mit
neuen Daten aktualisieren»):

* Variante 1 – Fokusfrage: Das Backend erzeugt bei jeder Anfrage eine vollständige
  Vega-Lite-Spezifikation inklusive der (aggregierten) Daten.
* Variante 3 – Exploration: Das Backend liefert eine Spezifikation ohne Daten (benannte
  Datenquelle «table») nur einmal aus. Danach holt das Frontend nur noch Daten und setzt
  sie über die View-API der react-vega-Komponente ein.
"""

import altair as alt
import pandas as pd

from data_store import DAYTYPES, WEEKDAYS

LOCATION_ORDER = ["Nord", "Mitte", "Süd", "Linthescher"]
LOCATION_COLORS = ["#1565c0", "#2e7d32", "#ef6c00", "#8e24aa"]
DAYTYPE_COLORS = ["#90a4ae", "#1565c0", "#7e57c2"]
COLOR_RAIN = "#1e88e5"
COLOR_DRY = "#f9a825"
DATA_NAME = "table"


def _values(df: pd.DataFrame) -> alt.Data:
    """DataFrame -> eingebettete Werte (Datum als ISO-String, NaN als null)."""
    out = df.copy()
    for col in out.columns:
        if pd.api.types.is_datetime64_any_dtype(out[col]):
            out[col] = out[col].dt.strftime("%Y-%m-%dT%H:%M:%S")
    out = out.astype(object).where(out.notna(), None)
    return alt.Data(values=out.to_dict(orient="records"))


def _finish(chart) -> dict:
    return chart.configure_view(stroke=None).configure_axis(labelFontSize=11, titleFontSize=12).to_dict()


def _location_color(legend: bool = True) -> alt.Color:
    return alt.Color(
        "location:N",
        title="Standort",
        scale=alt.Scale(domain=LOCATION_ORDER, range=LOCATION_COLORS),
        legend=alt.Legend(orient="top") if legend else None,
    )


# ---------------------------------------------------------------------------
# Fokusfrage (Variante 1: Spec inklusive Daten)
# ---------------------------------------------------------------------------


def rain_effect_bars(df: pd.DataFrame) -> dict:
    """Gruppiertes Balkendiagramm: Regeneffekt in % je Standort und Tagestyp."""
    hover = alt.selection_point(on="pointerover", fields=["location", "daytype"], empty=False)
    bars = (
        alt.Chart(_values(df))
        .mark_bar(cornerRadiusEnd=3)
        .encode(
            x=alt.X("location:N", title=None, sort=LOCATION_ORDER, axis=alt.Axis(labelAngle=0, labelFontSize=13)),
            xOffset=alt.XOffset("daytype:N", sort=DAYTYPES),
            y=alt.Y("effect:Q", title="Veränderung bei Regen (%)"),
            color=alt.Color(
                "daytype:N",
                title="Tagestyp",
                sort=DAYTYPES,
                scale=alt.Scale(domain=DAYTYPES, range=DAYTYPE_COLORS),
                legend=alt.Legend(orient="top"),
            ),
            opacity=alt.condition("datum.rain_hours < 200", alt.value(0.4), alt.value(1)),
            stroke=alt.condition(hover, alt.value("#222"), alt.value(None)),
            tooltip=[
                alt.Tooltip("location_name:N", title="Standort"),
                alt.Tooltip("daytype:N", title="Tagestyp"),
                alt.Tooltip("effect:Q", title="Veränderung (%)", format="+.1f"),
                alt.Tooltip("rain_mean:Q", title="Ø Passanten/h bei Regen", format=",.0f"),
                alt.Tooltip("dry_mean:Q", title="Ø Passanten/h trocken (Vergleich)", format=",.0f"),
                alt.Tooltip("rain_hours:Q", title="Regenstunden", format=","),
            ],
        )
        .add_params(hover)
    )
    zero = alt.Chart(alt.Data(values=[{"y": 0}])).mark_rule(color="#444").encode(y="y:Q")
    return _finish((bars + zero).properties(width="container", height=340))


def rain_effect_seasons(df: pd.DataFrame) -> dict:
    """Heatmap: Regeneffekt je Standort und Jahreszeit."""
    seasons = ["Frühling", "Sommer", "Herbst", "Winter"]
    base = alt.Chart(_values(df)).encode(
        x=alt.X("season:N", title=None, sort=seasons, axis=alt.Axis(labelAngle=0, orient="top")),
        y=alt.Y("location:N", title=None, sort=LOCATION_ORDER),
    )
    rect = base.mark_rect().encode(
        color=alt.Color(
            "effect:Q",
            title="Veränderung (%)",
            scale=alt.Scale(scheme="redblue", domainMid=0, domain=[-40, 40], clamp=True),
            legend=alt.Legend(orient="bottom", gradientLength=220),
        ),
        tooltip=[
            alt.Tooltip("location_name:N", title="Standort"),
            alt.Tooltip("season:N", title="Jahreszeit"),
            alt.Tooltip("effect:Q", title="Veränderung (%)", format="+.1f"),
            alt.Tooltip("rain_hours:Q", title="Regenstunden", format=","),
        ],
    )
    text = base.mark_text(fontSize=13).encode(
        text=alt.Text("effect:Q", format="+.0f"),
        color=alt.condition("abs(datum.effect) > 25", alt.value("white"), alt.value("#222")),
    )
    return _finish((rect + text).properties(width="container", height=200))


def rain_profile(df: pd.DataFrame, location_name: str) -> dict:
    """Tagesgang eines Standorts: Ø Passanten bei Regen vs. trockene Vergleichsstunden."""
    long = df.melt(id_vars=["hour", "rain_hours"], value_vars=["rain_mean", "dry_mean"], var_name="kind", value_name="value")
    long["kind"] = long["kind"].map({"rain_mean": "Regen", "dry_mean": "trocken (Vergleich)"})
    lines = (
        alt.Chart(_values(long))
        .mark_line(point=True, interpolate="monotone")
        .encode(
            x=alt.X("hour:O", title="Stunde (Ortszeit)", axis=alt.Axis(labelAngle=0)),
            y=alt.Y("value:Q", title="Ø Passanten pro Stunde"),
            color=alt.Color(
                "kind:N",
                title=location_name,
                scale=alt.Scale(domain=["trocken (Vergleich)", "Regen"], range=[COLOR_DRY, COLOR_RAIN]),
                legend=alt.Legend(orient="top"),
            ),
            tooltip=[
                alt.Tooltip("hour:O", title="Stunde"),
                alt.Tooltip("kind:N", title="Wetter"),
                alt.Tooltip("value:Q", title="Ø Passanten/h", format=",.0f"),
                alt.Tooltip("rain_hours:Q", title="Regenstunden"),
            ],
        )
    )
    area = (
        alt.Chart(_values(df))
        .mark_area(opacity=0.15, color=COLOR_RAIN, interpolate="monotone")
        .encode(x="hour:O", y="rain_mean:Q", y2="dry_mean:Q")
    )
    return _finish((area + lines).properties(width="container", height=300))


# ---------------------------------------------------------------------------
# Exploration (Variante 3: Spec ohne Daten, benannte Datenquelle «table»)
# ---------------------------------------------------------------------------


def template_timeseries() -> dict:
    # Diagramm ohne Daten, nur die "Hülle" (NamedData "table").
    # Die Daten schickt das Frontend später rein, spart Neuladen bei jedem Filter.
    legend_sel = alt.selection_point(fields=["location"], bind="legend")
    zoom = alt.selection_interval(bind="scales", encodings=["x"])
    chart = (
        alt.Chart(alt.NamedData(DATA_NAME))
        .mark_line(point=alt.OverlayMarkDef(size=12, filled=True), strokeWidth=1.8)
        .encode(
            x=alt.X("period:T", title="Zeit"),
            y=alt.Y("value:Q", title=None),
            color=_location_color(),
            opacity=alt.condition(legend_sel, alt.value(1), alt.value(0.12)),
            tooltip=[
                alt.Tooltip("location:N", title="Standort"),
                alt.Tooltip("period:T", title="Zeit", format="%d.%m.%Y %H:%M"),
                alt.Tooltip("value:Q", title="Wert", format=",.1f"),
                alt.Tooltip("hours:Q", title="gemessene Stunden"),
            ],
        )
        .add_params(legend_sel, zoom)
        .properties(width="container", height=340)
    )
    return _finish(chart)


def template_profile() -> dict:
    legend_sel = alt.selection_point(fields=["location"], bind="legend")
    chart = (
        alt.Chart(alt.NamedData(DATA_NAME))
        .mark_line(point=True)
        .encode(
            x=alt.X("hour:O", title="Stunde (Ortszeit)", axis=alt.Axis(labelAngle=0)),
            y=alt.Y("value:Q", title=None),
            color=_location_color(),
            opacity=alt.condition(legend_sel, alt.value(1), alt.value(0.12)),
            tooltip=[
                alt.Tooltip("location:N", title="Standort"),
                alt.Tooltip("hour:O", title="Stunde"),
                alt.Tooltip("value:Q", title="Wert", format=",.1f"),
            ],
        )
        .add_params(legend_sel)
        .properties(width="container", height=300)
    )
    return _finish(chart)


def template_heatmap() -> dict:
    chart = (
        alt.Chart(alt.NamedData(DATA_NAME))
        .mark_rect()
        .encode(
            x=alt.X("hour:O", title="Stunde", axis=alt.Axis(labelAngle=0)),
            y=alt.Y("weekday_name:O", title=None, sort=WEEKDAYS),
            color=alt.Color("value:Q", title="Wert", scale=alt.Scale(scheme="viridis"),
                            legend=alt.Legend(orient="top", gradientLength=220)),
            tooltip=[
                alt.Tooltip("weekday_name:O", title="Wochentag"),
                alt.Tooltip("hour:O", title="Stunde"),
                alt.Tooltip("value:Q", title="Wert", format=",.1f"),
            ],
        )
        .properties(width="container", height=230)
    )
    return _finish(chart)


def template_weather() -> dict:
    chart = (
        alt.Chart(alt.NamedData(DATA_NAME))
        .mark_bar()
        .encode(
            y=alt.Y("weather_label:N", title=None, sort="-x"),
            x=alt.X("value:Q", title=None),
            yOffset=alt.YOffset("location:N", sort=LOCATION_ORDER),
            color=_location_color(),
            tooltip=[
                alt.Tooltip("location:N", title="Standort"),
                alt.Tooltip("weather_label:N", title="Wetter"),
                alt.Tooltip("value:Q", title="Wert", format=",.1f"),
                alt.Tooltip("hours:Q", title="gemessene Stunden", format=","),
            ],
        )
        .properties(width="container", height=360)
    )
    return _finish(chart)


TEMPLATES = {
    "timeseries": template_timeseries,
    "profile": template_profile,
    "heatmap": template_heatmap,
    "weather": template_weather,
}
