// Farbklassen für den Regeneffekt auf der Karte (stärkerer Rückgang = dunkler)
export const EFFECT_CLASSES = [
  { max: -30, color: '#b71c1c', label: 'unter −30 %' },
  { max: -20, color: '#e65100', label: '−30 bis −20 %' },
  { max: -10, color: '#fb8c00', label: '−20 bis −10 %' },
  { max: 0, color: '#ffcc80', label: '−10 bis 0 %' },
  { max: Infinity, color: '#1e88e5', label: 'Zunahme' },
]

export function effectColor(effect) {
  return EFFECT_CLASSES.find((c) => effect < c.max)?.color ?? '#9e9e9e'
}

export const formatEffect = (value) =>
  `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(value).toLocaleString('de-CH', { maximumFractionDigits: 1 })} %`
