import { useState } from 'react'
import { Container, CssBaseline } from '@mui/material'
import Header from './components/Header.jsx'
import AboutView from './components/AboutView.jsx'
import LocationMap from './components/LocationMap.jsx'
import { useApi } from './useApi'

export default function App() {
  const [tab, setTab] = useState(2)
  const [selected, setSelected] = useState([])
  const locations = useApi('locations')
  const meta = useApi('meta')

  return (
    <>
      <CssBaseline />
      <Header tab={tab} onTabChange={setTab} />
      <Container sx={{ py: 3 }}>
        {locations.data && (
          <LocationMap
            locations={locations.data}
            markers={{}}
            selected={selected}
            onSelect={(id) => setSelected([id])}
          />
        )}
        <p>Ausgewählt: {selected.join(', ')}</p>
        {meta.data && tab === 2 && <AboutView meta={meta.data} />}
      </Container>
    </>
  )
}