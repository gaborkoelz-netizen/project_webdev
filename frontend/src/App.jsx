import { useApi } from './useApi'

export default function App() {
  const { data, loading, error } = useApi('locations')

  if (loading) return <p>Lade Standorte …</p>
  if (error) return <p>Fehler: {error}</p>
  return (
    <div style={{ padding: 24 }}>
      <h1>Regeneffekt an der Bahnhofstrasse</h1>
      <ul>
        {data.map((loc) => (
          <li key={loc.id}>
            {loc.name} (Daten ab {loc.start})
          </li>
        ))}
      </ul>
    </div>
  )
}