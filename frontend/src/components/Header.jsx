import { AppBar, Tab, Tabs, Toolbar, Typography } from '@mui/material'

// Kopfzeile mit Navigation. Der aktive Tab ist State in App.jsx (Lifting State Up),
// hier wird er nur angezeigt und über onTabChange geändert.
export default function Header({ tab, onTabChange }) {
  return (
    <AppBar position="sticky" elevation={1}>
      <Toolbar className="header-toolbar">
        <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
          🌧️ Regeneffekt an der Bahnhofstrasse
        </Typography>
        <Tabs value={tab} onChange={(_, value) => onTabChange(value)} textColor="inherit" indicatorColor="secondary">
          <Tab label="Fokusfrage" />
          <Tab label="Exploration" />
          <Tab label="Methode & Daten" />
        </Tabs>
      </Toolbar>
    </AppBar>
  )
}
