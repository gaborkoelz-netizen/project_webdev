import { Card, CardContent, Link, Stack, Typography } from '@mui/material'

export default function AboutView({ meta }) {
  return (
    <Card variant="outlined" sx={{ maxWidth: 920 }}>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h5">Methode & Daten</Typography>
          <Typography>
            Die Stadt Zürich zählt seit 2021 mit Laserscannern stündlich die Passanten an der Bahnhofstrasse (Nord, Mitte,
            Süd) und seit dem 14.03.2024 an der Lintheschergasse. Zu jeder Stunde ist auch die Wetterlage erfasst. Im
            Backend sind <strong>{meta.rows.toLocaleString('de-CH')}</strong> gültige Stundenwerte vom{' '}
            {new Date(meta.start).toLocaleDateString('de-CH')} bis {new Date(meta.end).toLocaleDateString('de-CH')}{' '}
            geladen.
          </Typography>

          <Typography variant="h6">So wird der Regeneffekt berechnet</Typography>
          <ol style={{ marginTop: 0 }}>
            <li>Stunden mit der Wetterlage «Regen» werden mit «trockenen» Stunden verglichen (klar, teilweise bewölkt, bewölkt). Schnee, Nebel und Wind bleiben aussen vor.</li>
            <li>
              Für jede Regenstunde ist der Vergleichswert der Durchschnitt aller trockenen Stunden am <em>selben Standort</em>, im{' '}
              <em>selben Monat</em>, am <em>selben Tagestyp</em> (Mo–Fr, Samstag, Sonntag) und zur <em>selben Uhrzeit</em>.
            </li>
            <li>Regeneffekt = Summe Passanten bei Regen ÷ Summe der Vergleichswerte − 1.</li>
            <li>Werte mit weniger als 200 Regenstunden gelten als unsicher und sind blass bzw. grau dargestellt.</li>
          </ol>

          <Typography variant="h6">Datenaufbereitung</Typography>
          <ul style={{ marginTop: 0 }}>
            <li>Zeitstempel von UTC in Zürcher Ortszeit umgerechnet.</li>
            <li>Stunden mit 0 Passanten gelten als Messausfall bzw. als Zeit vor der Inbetriebnahme und werden ignoriert.</li>
            <li>«ltr»/«rtl» bedeuten je nach Standort etwas anderes und werden zu «Richtung Hauptbahnhof» und «weg vom Hauptbahnhof» vereinheitlicht.</li>
            <li>Bahnhofstrasse (Süd) zählte bis Anfang März 2022 alle Personen als Kinder. Dort wird die Aufteilung Erwachsene/Kinder nicht verwendet.</li>
            <li>Die Standorte auf der Karte sind ungefähr gesetzt.</li>
          </ul>

          <Typography variant="body2" color="text.secondary">
            Quelle:{' '}
            <Link href="https://data.stadt-zuerich.ch/dataset/hystreet_fussgaengerfrequenzen" target="_blank" rel="noreferrer">
              Open Data Zürich, Passantenfrequenzen an der Bahnhofstrasse
            </Link>{' '}
            (CC BY). Hintergrundkarte © OpenStreetMap-Mitwirkende.
          </Typography>
        </Stack>
      </CardContent>
    </Card>
  )
}
