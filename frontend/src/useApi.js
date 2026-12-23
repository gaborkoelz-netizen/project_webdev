import { useEffect, useState } from 'react'
import { fetchJson } from './api'

// Eigener Hook für API-Anfragen: useEffect + fetch, wie in WID 8 (Folie 13).
//
//   const { data, loading, error } = useApi('rain-effect', { start: '2024-01-01' })
//
// - Die Anfrage startet nur, wenn sich Pfad oder Parameter ändern (Abhängigkeitsliste).
// - enabled = false: (noch) nichts laden, z.B. solange ein Tab unsichtbar ist.
// - loading und error erlauben Feedback im Interface (Ladekreis, Fehlermeldung).
export function useApi(path, params = {}, enabled = true) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState(null)

  // Objekte werden in JavaScript per Referenz verglichen (WID 4). Ein neues, aber gleiches
  // params-Objekt würde useEffect sonst bei jedem Rendern neu auslösen. Als Text verglichen
  // ändert sich die Abhängigkeit nur, wenn sich die Werte wirklich ändern.
  const paramsText = JSON.stringify(params)

  useEffect(() => {
    if (!enabled) return
    // Kommt die Antwort einer alten Anfrage erst nach einer neueren an, ignorieren wir sie.
    // Bsp.: 2x schnell den Filter gewechselt -> nur die letzte Antwort zählt.
    // Sonst könnte die alte, langsamere Antwort die neue überschreiben.
    let ignore = false
    setLoading(true)
    setError(null)
    fetchJson(path, JSON.parse(paramsText))
      .then((json) => {
        if (ignore) return
        setData(json)
        setLoading(false)
      })
      .catch((err) => {
        if (ignore) return
        setData(null)
        setError(err.message)
        setLoading(false)
      })
    // Aufräumfunktion: läuft, bevor der Effekt mit neuen Werten erneut startet
    return () => {
      ignore = true
    }
  }, [path, paramsText, enabled])

  return { data, loading, error }
}
