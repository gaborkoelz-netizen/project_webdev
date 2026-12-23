import { VegaEmbed } from 'react-vega'
import LoadingBox from './LoadingBox.jsx'
import { EMBED_OPTIONS } from './chartLocale'

// Variante 1: Das Backend schickt eine komplette Vega-Lite-Spec (mit Daten),
// die react-vega unverändert darstellt.
export default function VegaChart({ spec, loading, error, minHeight }) {
  return (
    <LoadingBox loading={loading} error={error} minHeight={minHeight}>
      {spec && <VegaEmbed className="vega-chart" spec={spec} options={EMBED_OPTIONS} />}
    </LoadingBox>
  )
}
