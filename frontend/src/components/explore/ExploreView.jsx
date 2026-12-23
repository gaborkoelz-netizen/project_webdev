import { useEffect, useState } from 'react'
import { Alert, Card, CardContent, Stack, Tab, Tabs, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material'
import FilterPanel from './FilterPanel.jsx'
import LocationMap from '../LocationMap.jsx'
import DataChart from '../DataChart.jsx'
import { useApi } from '../../useApi'

const MAX_HOURLY_DAYS = 62
const AGGREGATIONS = { hour: 'Stunde', day: 'Tag', week: 'Woche', month: 'Monat' }
const COLORS = { 331: '#1565c0', 329: '#2e7d32', 330: '#ef6c00', 670: '#8e24aa' }

const INITIAL_FILTERS = {
  locations: [331, 329, 330, 670],
  start: '2024-01-01',
  end: '2024-12-31',
  metric: 'total',
  daytype: 'all',
  weather: [],
}

function spanInDays(filters, meta) {
  const start = new Date(filters.start || meta.start)
  const end = new Date(filters.end || meta.end)
  return (end - start) / 86400000
}

export default function ExploreView({ locations, meta, active }) {
  // Erst laden, wenn der Tab zum ersten Mal geöffnet wird
  const [activated, setActivated] = useState(active)
  useEffect(() => {
    if (active) setActivated(true)
  }, [active])

  const [filters, setFilters] = useState(INITIAL_FILTERS)
  const [agg, setAgg] = useState('week')
  const [chartTab, setChartTab] = useState(0)
  const [heatLocation, setHeatLocation] = useState(331)

  const updateFilter = (key, value) => setFilters((f) => ({ ...f, [key]: value }))
  const toggleLocation = (id) =>
    updateFilter('locations', filters.locations.includes(id) ? filters.locations.filter((x) => x !== id) : [...filters.locations, id])

  const metricLabel = meta.metrics.find((m) => m.id === filters.metric)?.label
  const hourAllowed = spanInDays(filters, meta) <= MAX_HOURLY_DAYS
  const aggregation = !hourAllowed && agg === 'hour' ? 'day' : agg
  const hasLocations = filters.locations.length > 0
  const heatId = filters.locations.includes(heatLocation) ? heatLocation : filters.locations[0]

  const base = { start: filters.start, end: filters.end, metric: filters.metric, daytype: filters.daytype }
  const withLocations = { ...base, locations: filters.locations }

  // Nur die Daten des sichtbaren Diagramms laden -> wenig Datenverkehr
  const stats = useApi('stats/locations', { ...base, weather: filters.weather }, activated)
  const series = useApi('stats/timeseries', { ...withLocations, weather: filters.weather, agg: aggregation }, activated && hasLocations && chartTab === 0)
  const profile = useApi('stats/daily-profile', { ...withLocations, weather: filters.weather }, activated && hasLocations && chartTab === 1)
  const heatmap = useApi(
    `locations/${heatId}/heatmap`,
    { start: filters.start, end: filters.end, metric: filters.metric, weather: filters.weather },
    activated && hasLocations && chartTab === 2,
  )
  const byWeather = useApi('stats/by-weather', withLocations, activated && hasLocations && chartTab === 3)

  // Kartensymbole: Grösse proportional zur gewählten Kennzahl
  const statRows = (stats.data ?? []).filter((r) => r.value !== null)
  const maxValue = Math.max(1, ...statRows.map((r) => r.value))
  const markers = {}
  for (const r of statRows) {
    markers[r.location_id] = {
      color: COLORS[r.location_id],
      radius: 8 + 22 * Math.sqrt(r.value / maxValue),
      label: r.value.toLocaleString('de-CH', { maximumFractionDigits: 1 }),
    }
  }

  if (!activated) return null

  return (
    <div className="explore-grid">
      <FilterPanel filters={filters} onChange={updateFilter} locations={locations} meta={meta} />

      <Stack spacing={2}>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6">{metricLabel} je Standort</Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Kreisgrösse = Kennzahl im gewählten Zeitraum, schwarzer Rand = ausgewählt.
            </Typography>
            {stats.error && <Alert severity="warning">{stats.error}</Alert>}
            <LocationMap locations={locations} markers={markers} selected={filters.locations} onSelect={toggleLocation} height={340} />
          </CardContent>
        </Card>

        <Card variant="outlined">
          <Tabs value={chartTab} onChange={(_, v) => setChartTab(v)} variant="scrollable" sx={{ borderBottom: 1, borderColor: 'divider' }}>
            <Tab label="Zeitreihe" />
            <Tab label="Tagesgang" />
            <Tab label="Wochentag × Stunde" />
            <Tab label="Nach Wetter" />
          </Tabs>
          <CardContent>
            {!hasLocations && <Alert severity="info">Bitte mindestens einen Standort auswählen.</Alert>}

            {hasLocations && chartTab === 0 && (
              <>
                <Stack direction="row" spacing={2} sx={{ alignItems: 'center', mb: 1, flexWrap: 'wrap' }}>
                  <Typography variant="body2">Aggregation:</Typography>
                  <ToggleButtonGroup size="small" exclusive value={aggregation} onChange={(_, v) => v && setAgg(v)}>
                    {Object.entries(AGGREGATIONS).map(([key, label]) =>
                      key === 'hour' && !hourAllowed ? (
                        <Tooltip key={key} title={`Stundenwerte nur für Zeiträume bis ${MAX_HOURLY_DAYS} Tage`}>
                          <span>
                            <ToggleButton value={key} disabled>
                              {label}
                            </ToggleButton>
                          </span>
                        </Tooltip>
                      ) : (
                        <ToggleButton key={key} value={key}>
                          {label}
                        </ToggleButton>
                      ),
                    )}
                  </ToggleButtonGroup>
                  <Typography variant="caption" color="text.secondary">
                    Mausrad zoomt, Ziehen verschiebt, Klick auf die Legende hebt einen Standort hervor.
                  </Typography>
                </Stack>
                <DataChart template="timeseries" data={series.data} yTitle={metricLabel} loading={series.loading} error={series.error} minHeight={360} />
              </>
            )}

            {hasLocations && chartTab === 1 && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Durchschnitt je Tagesstunde im gewählten Zeitraum.
                </Typography>
                <DataChart template="profile" data={profile.data} yTitle={metricLabel} loading={profile.loading} error={profile.error} minHeight={320} />
              </>
            )}

            {hasLocations && chartTab === 2 && (
              <>
                <ToggleButtonGroup size="small" exclusive value={heatId} onChange={(_, v) => v && setHeatLocation(v)} sx={{ mb: 1 }}>
                  {locations
                    .filter((l) => filters.locations.includes(l.id))
                    .map((l) => (
                      <ToggleButton key={l.id} value={l.id}>
                        {l.short}
                      </ToggleButton>
                    ))}
                </ToggleButtonGroup>
                <DataChart template="heatmap" data={heatmap.data} yTitle={metricLabel} loading={heatmap.loading} error={heatmap.error} minHeight={260} />
              </>
            )}

            {hasLocations && chartTab === 3 && (
              <>
                <Typography variant="body2" color="text.secondary" gutterBottom>
                  Der Wetterfilter gilt hier nicht. Kombinationen mit weniger als 10 Messstunden sind ausgeblendet.
                </Typography>
                <DataChart template="weather" data={byWeather.data} yTitle={metricLabel} loading={byWeather.loading} error={byWeather.error} minHeight={380} />
              </>
            )}
          </CardContent>
        </Card>
      </Stack>
    </div>
  )
}
