import Password from '@/pages/Password'
import CloudSync from '@/components/CloudSync'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from '@/auth/AuthProvider'
import ProtectedRoute from '@/components/auth/ProtectedRoute'
import TopNav from '@/components/layout/TopNav'
import AuthCallback from '@/pages/AuthCallback'
import Home from '@/pages/Home'
import Login from '@/pages/Login'
import Practice from '@/pages/Practice'
import Recordings from '@/pages/Recordings'
import Admin from '@/pages/Admin'

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <div className="min-h-dvh bg-zinc-50">
          <TopNav />
          <CloudSync />
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/password" element={<ProtectedRoute><Password /></ProtectedRoute>} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Home />
                </ProtectedRoute>
              }
            />
            <Route
              path="/practice/:pieceId"
              element={
                <ProtectedRoute>
                  <Practice />
                </ProtectedRoute>
              }
            />
            <Route
              path="/recordings"
              element={
                <ProtectedRoute>
                  <Recordings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireRole="admin">
                  <Admin />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>
      </AuthProvider>
    </Router>
  )
}
