import { useEffect, useState } from 'react'
import { Alert, Box, Container, CssBaseline, ThemeProvider, createTheme } from '@mui/material'
import Header from './components/Header.jsx'
import FocusView from './components/focus/FocusView.jsx'
import ExploreView from './components/explore/ExploreView.jsx'
import AboutView from './components/AboutView.jsx'
import { useApi } from './useApi'

const theme = createTheme({
  palette: { primary: { main: '#1565c0' }, secondary: { main: '#f9a825' } },
  shape: { borderRadius: 8 },
})

export default function App() {
  const [tab, setTab] = useState(0)
  // Daten, die mehrere Ansichten brauchen, werden hier einmal geladen und als Props weitergegeben
  const locations = useApi('locations')
  const meta = useApi('meta')

  // Vega-Diagramme mit width="container" messen ihre Breite beim Resize-Event neu.
  // Nach einem Tab-Wechsel lösen wir das Event aus, damit sichtbar gewordene Diagramme passen.
  useEffect(() => {
    const id = setTimeout(() => window.dispatchEvent(new Event('resize')), 50)
    return () => clearTimeout(id)
  }, [tab])

  const backendError = locations.error || meta.error

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Header tab={tab} onTabChange={setTab} />
      <Container maxWidth="xl" sx={{ py: 3 }}>
        {backendError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Das Backend ist nicht erreichbar ({backendError}). Läuft «uvicorn main:app» im Ordner backend?
          </Alert>
        )}
        {locations.data && meta.data && (
          <>
            {/* Alle Ansichten bleiben gemountet, damit Filter beim Tab-Wechsel erhalten bleiben */}
            <Box hidden={tab !== 0}>
              <FocusView locations={locations.data} meta={meta.data} />
            </Box>
            <Box hidden={tab !== 1}>
              <ExploreView locations={locations.data} meta={meta.data} active={tab === 1} />
            </Box>
            <Box hidden={tab !== 2}>
              <AboutView meta={meta.data} />
            </Box>
          </>
        )}
      </Container>
    </ThemeProvider>
  )
}
