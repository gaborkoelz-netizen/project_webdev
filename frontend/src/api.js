// Kommunikation mit dem FastAPI-Backend (vgl. WID 8 – Web APIs, L12 – API-Integration).
// Im Entwicklungsmodus leitet Vite alle Anfragen an /api an http://localhost:8000 weiter
// (siehe vite.config.js).

// Baut die URL mit Query-Parametern, z.B.
//   buildUrl('stats/timeseries', { locations: [329, 331], agg: 'week' })
//   -> '/api/stats/timeseries?locations=329,331&agg=week'
// Leere Werte werden weggelassen, Arrays werden kommagetrennt übergeben.
export function buildUrl(path, params = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value) && value.length === 0) continue
    query.set(key, Array.isArray(value) ? value.join(',') : value)
  }
  const queryString = query.toString()
  return queryString ? `/api/${path}?${queryString}` : `/api/${path}`
}

// Holt JSON vom Backend. fetch() gibt ein Promise zurück (WID 8, Folie 12).
// Bei einem HTTP-Fehler (Status 4xx/5xx) lesen wir die Fehlermeldung des Backends
// aus dem Feld «detail» und werfen sie als Error, damit .catch() sie anzeigen kann.
export function fetchJson(path, params) {
  return fetch(buildUrl(path, params))
    .then((response) => response.json().then((body) => ({ ok: response.ok, status: response.status, body })))
    .then(({ ok, status, body }) => {
      if (ok) return body
      const message = typeof body.detail === 'string' ? body.detail : body.detail?.[0]?.msg
      throw new Error(message || `Fehler ${status}`)
    })
}
