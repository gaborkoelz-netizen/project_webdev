import {
  Box,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormLabel,
  InputLabel,
  MenuItem,
  OutlinedInput,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'

const PRESETS = [
  { label: 'Alles', start: '', end: '' },
  { label: '2024', start: '2024-01-01', end: '2024-12-31' },
  { label: 'April 2024', start: '2024-04-01', end: '2024-04-30' },
  { label: 'Advent 2024', start: '2024-11-28', end: '2024-12-24' },
  { label: 'Sommer 2025', start: '2025-06-01', end: '2025-07-30' },
]

// Filter der Exploration. Die Komponente ist «stateless»: Alle Werte liegen in
// ExploreView (Lifting State Up) und werden über onChange(key, value) geändert.
export default function FilterPanel({ filters, onChange, locations, meta }) {
  const toggleLocation = (id) => {
    const next = filters.locations.includes(id)
      ? filters.locations.filter((x) => x !== id)
      : [...filters.locations, id]
    onChange('locations', next)
  }

  return (
    <Card variant="outlined" className="filter-panel">
      <CardContent>
        <Stack spacing={2.5}>
          <Typography variant="h6">Filter</Typography>

          <FormControl component="fieldset">
            <FormLabel component="legend">Standorte (auch per Klick auf die Karte)</FormLabel>
            <FormGroup>
              {locations.map((loc) => (
                <FormControlLabel
                  key={loc.id}
                  control={<Checkbox checked={filters.locations.includes(loc.id)} onChange={() => toggleLocation(loc.id)} />}
                  label={loc.id === 670 ? `${loc.name} (ab ${new Date(loc.start).toLocaleDateString('de-CH')})` : loc.name}
                />
              ))}
            </FormGroup>
          </FormControl>

          <Box>
            <FormLabel>Zeitraum</FormLabel>
            <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, my: 1 }}>
              {PRESETS.map((p) => (
                <Chip
                  key={p.label}
                  size="small"
                  label={p.label}
                  clickable
                  color={filters.start === p.start && filters.end === p.end ? 'primary' : 'default'}
                  onClick={() => {
                    onChange('start', p.start)
                    onChange('end', p.end)
                  }}
                />
              ))}
            </Stack>
            <Stack direction="row" spacing={1}>
              <TextField
                label="Von"
                type="date"
                size="small"
                fullWidth
                value={filters.start}
                onChange={(e) => onChange('start', e.target.value)}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: meta.start, max: meta.end } }}
              />
              <TextField
                label="Bis"
                type="date"
                size="small"
                fullWidth
                value={filters.end}
                onChange={(e) => onChange('end', e.target.value)}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: meta.start, max: meta.end } }}
              />
            </Stack>
          </Box>

          <FormControl size="small" fullWidth>
            <InputLabel id="metric-label">Kennzahl</InputLabel>
            <Select labelId="metric-label" label="Kennzahl" value={filters.metric} onChange={(e) => onChange('metric', e.target.value)}>
              {meta.metrics.map((m) => (
                <MenuItem key={m.id} value={m.id}>
                  {m.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Box>
            <FormLabel>Tage</FormLabel>
            <ToggleButtonGroup
              size="small"
              exclusive
              fullWidth
              value={filters.daytype}
              onChange={(_, v) => v && onChange('daytype', v)}
              sx={{ mt: 0.5 }}
            >
              <ToggleButton value="all">Alle</ToggleButton>
              <ToggleButton value="workday">Mo–Fr</ToggleButton>
              <ToggleButton value="saturday">Sa</ToggleButton>
              <ToggleButton value="sunday">So</ToggleButton>
            </ToggleButtonGroup>
          </Box>

          <FormControl size="small" fullWidth>
            <InputLabel id="weather-label">Wetter (leer = alle)</InputLabel>
            <Select
              labelId="weather-label"
              multiple
              value={filters.weather}
              onChange={(e) => onChange('weather', e.target.value)}
              input={<OutlinedInput label="Wetter (leer = alle)" />}
              renderValue={(values) => values.map((v) => meta.weather.find((w) => w.id === v)?.label).join(', ')}
            >
              {meta.weather.map((w) => (
                <MenuItem key={w.id} value={w.id}>
                  <Checkbox size="small" checked={filters.weather.includes(w.id)} />
                  {w.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Stack>
      </CardContent>
    </Card>
  )
}
