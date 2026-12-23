import { Alert, Box, CircularProgress } from '@mui/material'

// Gemeinsamer Rahmen für Diagramme: zeigt Ladeindikator oder Fehlermeldung (Feedback für Nutzende)
export default function LoadingBox({ loading, error, minHeight = 200, children }) {
  if (error) return <Alert severity="warning">{error}</Alert>
  return (
    <Box sx={{ position: 'relative', minHeight }}>
      {loading && (
        <Box className="loading-overlay">
          <CircularProgress size={32} />
        </Box>
      )}
      {children}
    </Box>
  )
}
