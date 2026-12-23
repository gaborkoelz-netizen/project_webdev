import { useEffect, useState } from 'react'
import { VegaEmbed } from 'react-vega'
import LoadingBox from './LoadingBox.jsx'
import { EMBED_OPTIONS } from './chartLocale'
import { useApi } from '../useApi'

// Variante 3: Die Spec (ohne Daten) wird nur einmal vom Backend geladen.
// Neue Daten werden über die View-API in die benannte Datenquelle «table»
// geschrieben – das Diagramm wird nicht neu aufgebaut.
export default function DataChart({ template, data, yTitle, loading, error, minHeight }) {
  const specRequest = useApi(`charts/${template}`)
  const [view, setView] = useState(null)

  // Achsentitel hängt von der gewählten Kennzahl ab -> in die Spec einsetzen
  const spec = specRequest.data && yTitle ? withTitle(specRequest.data, yTitle) : specRequest.data

  useEffect(() => {
    if (view && data) {
      // Nur die Daten im bestehenden Diagramm austauschen, nicht alles neu zeichnen.
      // "table" muss gleich heissen wie in charts.py, sonst bleibt das Diagramm leer.
      view.data('table', data).runAsync()
    }
  }, [view, data])

  return (
    <LoadingBox loading={loading || specRequest.loading} error={error || specRequest.error} minHeight={minHeight}>
      {spec && <VegaEmbed className="vega-chart" spec={spec} options={EMBED_OPTIONS} onEmbed={(result) => setView(result.view)} />}
    </LoadingBox>
  )
}

function withTitle(spec, title) {
  const enc = spec.encoding
  const channel = enc.y?.field === 'value' ? 'y' : enc.x?.field === 'value' ? 'x' : 'color'
  return { ...spec, encoding: { ...enc, [channel]: { ...enc[channel], title } } }
}
