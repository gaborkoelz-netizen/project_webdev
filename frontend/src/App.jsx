import { useState } from 'react'
import { Container, CssBaseline } from '@mui/material'
import Header from './components/Header.jsx'
import AboutView from './components/AboutView.jsx'
import FocusView from './components/focus/FocusView.jsx'
import { useApi } from './useApi'

export default function App() {
  const [tab, setTab] = useState(0)
  const locations = useApi('locations')
  const meta = useApi('meta')

  return (
    <>
      <CssBaseline />
      <Header tab={tab} onTabChange={setTab} />
      <Container sx={{ py: 3 }}>
        {locations.data && meta.data && tab === 0 && <FocusView locations={locations.data} meta={meta.data} />}
        {meta.data && tab === 2 && <AboutView meta={meta.data} />}
      </Container>
    </>
  )
}