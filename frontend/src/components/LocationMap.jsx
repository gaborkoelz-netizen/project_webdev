import { useEffect } from 'react'
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet'

// Passt den Kartenausschnitt an alle Standorte an. invalidateSize ist nötig,
// weil die Karte in einem (noch) unsichtbaren Tab erzeugt werden kann.
function FitToLocations({ locations }) {
  const map = useMap()
  useEffect(() => {
    const fit = () => {
      map.invalidateSize()
      map.fitBounds(
        locations.map((l) => [l.lat, l.lon]),
        { padding: [50, 50], animate: false },
      )
    }
    const id = setTimeout(fit, 100)
    window.addEventListener('resize', fit)
    return () => {
      clearTimeout(id)
      window.removeEventListener('resize', fit)
    }
  }, [map, locations])
  return null
}

// Webkarte mit den Messstandorten (React-Leaflet).
// Props:
//   locations  – Liste der Standorte {id, name, short, lat, lon}
//   markers    – Objekt id -> {radius, color, label}, berechnet von der Eltern-Komponente
//   selected   – Array der ausgewählten IDs (gefüllte Kreise)
//   onSelect   – wird mit der ID aufgerufen, wenn ein Kreis angeklickt wird
export default function LocationMap({ locations, markers, selected = [], onSelect, height = 360 }) {
  return (
    <div className="map-wrapper" style={{ height }}>
      <MapContainer center={[47.3727, 8.539]} zoom={16} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitToLocations locations={locations} />
        {locations.map((loc) => {
          const marker = markers[loc.id] ?? { radius: 6, color: '#9e9e9e', label: 'keine Daten' }
          const isSelected = selected.includes(loc.id)
          // Lintheschergasse liegt neben Nord -> Beschriftung oben, damit sie sich nicht überlappen
          const top = loc.id === 670
          return (
            <CircleMarker
              key={loc.id}
              center={[loc.lat, loc.lon]}
              radius={marker.radius}
              pathOptions={{
                color: isSelected ? '#212121' : marker.color,
                fillColor: marker.color,
                fillOpacity: isSelected ? 0.85 : 0.55,
                weight: isSelected ? 3 : 1.5,
              }}
              eventHandlers={{ click: () => onSelect?.(loc.id) }}
            >
              <Tooltip
                direction={top ? 'top' : 'right'}
                offset={top ? [0, -marker.radius] : [marker.radius, 0]}
                className="map-label"
                permanent
                interactive
              >
                {loc.short}: {marker.label}
              </Tooltip>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
