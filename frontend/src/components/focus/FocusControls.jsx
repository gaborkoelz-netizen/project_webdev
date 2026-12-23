import { useState } from 'react'
import { Box, Chip, Slider, Stack, TextField, Typography } from '@mui/material'

const PERIODS = [
  { label: 'Ganzer Zeitraum', start: '', end: '' },
  { label: '2022', start: '2022-01-01', end: '2022-12-31' },
  { label: '2023', start: '2023-01-01', end: '2023-12-31' },
  { label: '2024', start: '2024-01-01', end: '2024-12-31' },
  { label: '2025', start: '2025-01-01', end: '2025-12-31' },
]

// Steuerung der Fokusfrage: Zeitraum und Tageszeit.
// Die Werte liegen als State in FocusView (Lifting State Up) und kommen als Props herein.
export default function FocusControls({ range, onRangeChange, hours, onHoursChange, meta }) {
  // Lokaler State für das Ziehen am Slider; erst beim Loslassen wird eine neue Anfrage ausgelöst
  const [sliderValue, setSliderValue] = useState(hours)
  return (
    <Stack direction={{ xs: 'column', lg: 'row' }} spacing={3} sx={{ alignItems: { lg: 'center' } }}>
      <Box>
        <Typography variant="caption" color="text.secondary">
          Zeitraum
        </Typography>
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
          {PERIODS.map((p) => (
            <Chip
              key={p.label}
              label={p.label}
              clickable
              color={range.start === p.start && range.end === p.end ? 'primary' : 'default'}
              onClick={() => onRangeChange({ start: p.start, end: p.end })}
            />
          ))}
        </Stack>
      </Box>
      <Stack direction="row" spacing={1}>
        <TextField
          label="Von"
          type="date"
          size="small"
          value={range.start}
          onChange={(e) => onRangeChange({ ...range, start: e.target.value })}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: meta.start, max: meta.end } }}
        />
        <TextField
          label="Bis"
          type="date"
          size="small"
          value={range.end}
          onChange={(e) => onRangeChange({ ...range, end: e.target.value })}
          slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: meta.start, max: meta.end } }}
        />
      </Stack>
      <Box sx={{ minWidth: 260, flexGrow: 1, maxWidth: 420, px: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Tageszeit: {sliderValue[0]}–{sliderValue[1]} Uhr
        </Typography>
        <Slider
          value={sliderValue}
          onChange={(_, value) => value[1] - value[0] >= 1 && setSliderValue(value)}
          onChangeCommitted={(_, value) => onHoursChange(value)}
          min={0}
          max={24}
          step={1}
          marks={[0, 6, 10, 19, 24].map((v) => ({ value: v, label: `${v}` }))}
          disableSwap
          valueLabelDisplay="auto"
          getAriaLabel={(i) => (i === 0 ? 'Startstunde' : 'Endstunde')}
        />
      </Box>
    </Stack>
  )
}
