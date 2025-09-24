import React from 'react'
import { QueryClient, QueryClientProvider } from 'react-query'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { Toaster } from '@/components/ui/toaster'
import { ThemeProvider } from '@/components/theme-provider'
import { DateTimeProvider } from '@/contexts/DateTimeContext'
import Layout from '@/components/layout/Layout'
import Dashboard from '@/components/pages/Dashboard'
import MapView from '@/components/pages/MapView'
import ChatInterface from '@/components/pages/ChatInterface'
import DataExplorer from '@/components/pages/DataExplorer'
import IntegrationsHub from '@/components/pages/IntegrationsHub'
import Settings from '@/components/pages/Settings'
import NetCDFUploadPage from '@/components/pages/NetCDFUpload'
import Analytics from '@/components/pages/Analytics'
import Reports from '@/components/pages/Reports'
import Profile from '@/components/pages/Profile'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="system" storageKey="floatchat-ui-theme">
        <DateTimeProvider>
          <Router>
            <div className="min-h-screen bg-gradient-to-br from-ocean-50 via-white to-marine-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
              <Layout>
                <Routes>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/map" element={<MapView />} />
                  <Route path="/chat" element={<ChatInterface />} />
                  <Route path="/data" element={<DataExplorer />} />
                  <Route path="/integrations" element={<IntegrationsHub />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/upload-netcdf" element={<NetCDFUploadPage />} />
                  <Route path="/analytics" element={<Analytics />} />
                  <Route path="/reports" element={<Reports />} />
                  <Route path="/profile" element={<Profile />} />
                </Routes>
              </Layout>
            </div>
          </Router>
          <Toaster />
        </DateTimeProvider>
      </ThemeProvider>
    </QueryClientProvider>
  )
}

export default App
