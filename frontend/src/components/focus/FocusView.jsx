import { useState } from 'react'
import {
  Alert,
  Card,
  CardContent,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import FocusControls from './FocusControls.jsx'
import LocationMap from '../LocationMap.jsx'
import VegaChart from '../VegaChart.jsx'
import { EFFECT_CLASSES, effectColor, formatEffect } from './effectColors'
import { useApi } from '../../useApi'

const DAYTYPES = [
  { id: 'Mo–Fr', api: 'workday', label: 'Mo–Fr' },
  { id: 'Samstag', api: 'saturday', label: 'Samstag' },
  { id: 'Sonntag', api: 'sunday', label: 'Sonntag' },
]

// Formuliert die Antwort auf die Fokusfrage aus den Zahlen des Backends
function Answer({ rows, daytype }) {
  const reliable = rows.filter((r) => r.daytype === daytype && r.reliable).sort((a, b) => a.effect - b.effect)
  if (reliable.length === 0) return <>Für diesen Tagestyp gibt es zu wenige Regenstunden.</>
  const worst = reliable[0]
  const best = reliable[reliable.length - 1]
  return (
    <>
      <strong>{daytype}:</strong> Am stärksten bricht die Passantenzahl bei Regen an der{' '}
      <strong>{worst.location_name}</strong> ein ({formatEffect(worst.effect)}, von Ø {Math.round(worst.dry_mean).toLocaleString('de-CH')}{' '}
      auf {Math.round(worst.rain_mean).toLocaleString('de-CH')} Personen pro Stunde). Am wenigsten an der{' '}
      <strong>{best.location_name}</strong> ({formatEffect(best.effect)}).
    </>
  )
}

export default function FocusView({ locations, meta }) {
  const [range, setRange] = useState({ start: '', end: '' })
  const [hours, setHours] = useState([10, 19])
  const [daytype, setDaytype] = useState('Samstag')
  const [profileLocation, setProfileLocation] = useState(330)

  const effectParams = { ...range, hour_from: hours[0], hour_to: hours[1] }
  const effect = useApi('rain-effect', effectParams)
  const profileDaytype = DAYTYPES.find((d) => d.id === daytype).api
  const profile = useApi(`locations/${profileLocation}/rain-profile`, { ...range, daytype: profileDaytype })

  const rows = effect.data ? effect.data.table : []
  const current = rows.filter((r) => r.daytype === daytype)

  // Kartensymbole: Farbe = Regeneffekt, Grösse = Passanten bei trockenem Wetter
  const maxDry = Math.max(1, ...current.map((r) => r.dry_mean))
  const markers = {}
  for (const r of current) {
    markers[r.location_id] = {
      color: r.reliable ? effectColor(r.effect) : '#bdbdbd',
      radius: 10 + 20 * Math.sqrt(r.dry_mean / maxDry),
      label: `${formatEffect(r.effect)}${r.reliable ? '' : ' (unsicher)'}`,
    }
  }

  return (
    <Stack spacing={3}>
      <div>
        <Typography variant="h4" component="h2" gutterBottom>
          Wo an der Bahnhofstrasse bricht die Passantenzahl bei Regen am stärksten ein?
        </Typography>
        <Typography color="text.secondary">
          Verglichen wird jede Regenstunde mit trockenen Stunden am selben Standort, im selben Monat, am selben
          Tagestyp und zur selben Uhrzeit. So spielen Jahreszeit und Tageszeit keine Rolle. Ein Wert von −20 % heisst:
          Bei Regen sind 20 % weniger Leute unterwegs als an vergleichbaren trockenen Stunden.
        </Typography>
      </div>

      <Card variant="outlined">
        <CardContent>
          <FocusControls range={range} onRangeChange={setRange} hours={hours} onHoursChange={setHours} meta={meta} />
        </CardContent>
      </Card>

      {effect.error && <Alert severity="warning">{effect.error}</Alert>}

      <Alert severity="info" icon={false} sx={{ fontSize: '1.05rem' }}>
        {rows.length ? <Answer rows={rows} daytype={daytype} /> : <Skeleton width="70%" />}
      </Alert>

      <div className="focus-grid">
        <Card variant="outlined" className="span-5">
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="h6">Karte</Typography>
              <ToggleButtonGroup size="small" exclusive value={daytype} onChange={(_, v) => v && setDaytype(v)}>
                {DAYTYPES.map((d) => (
                  <ToggleButton key={d.id} value={d.id}>
                    {d.label}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>
            </Stack>
            <LocationMap
              locations={locations}
              markers={markers}
              selected={[profileLocation]}
              onSelect={setProfileLocation}
              height={380}
            />
            <div className="map-legend">
              {EFFECT_CLASSES.map((c) => (
                <span key={c.label}>
                  <span className="swatch" style={{ background: c.color }} />
                  {c.label}
                </span>
              ))}
              <span>Kreisgrösse = Ø Passanten bei trockenem Wetter. Klick wählt den Standort für den Tagesgang.</span>
            </div>
          </CardContent>
        </Card>

        <Card variant="outlined" className="span-7">
          <CardContent>
            <Typography variant="h6">Veränderung bei Regen je Standort und Tagestyp</Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Blasse Balken beruhen auf weniger als 200 Regenstunden und sind unsicher.
            </Typography>
            <VegaChart spec={effect.data?.charts.by_daytype} loading={effect.loading} minHeight={360} />
          </CardContent>
        </Card>

        <Card variant="outlined" className="span-6">
          <CardContent>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="h6">Tagesgang an Regentagen</Typography>
              <FormControl size="small" sx={{ minWidth: 220 }}>
                <InputLabel id="profile-location">Standort</InputLabel>
                <Select
                  labelId="profile-location"
                  label="Standort"
                  value={profileLocation}
                  onChange={(e) => setProfileLocation(e.target.value)}
                >
                  {locations.map((l) => (
                    <MenuItem key={l.id} value={l.id}>
                      {l.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Stack>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {daytype}: Ø Passanten pro Stunde bei Regen und in den trockenen Vergleichsstunden.
            </Typography>
            <VegaChart spec={profile.data?.chart} loading={profile.loading} error={profile.error} minHeight={320} />
          </CardContent>
        </Card>

        <Card variant="outlined" className="span-6">
          <CardContent>
            <Typography variant="h6">Ist der Effekt in jeder Jahreszeit gleich?</Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Veränderung bei Regen in %, alle Tagestypen zusammen.
            </Typography>
            <VegaChart spec={effect.data?.charts.by_season} loading={effect.loading} minHeight={260} />
          </CardContent>
        </Card>
      </div>
    </Stack>
  )
}
