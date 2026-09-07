import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import Login from './pages/Login';
import Register from './pages/Register';
import EmployeeDashboard from './pages/EmployeeDashboard';
import HRDashboard from './pages/HRDashboard';
import { useAuth } from './context/useAuth';

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <div className="page-loading">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;

  return <Navigate to={user.role === 'hr' ? '/hr' : '/employee'} replace />;
}

function PrivateLayout({ children }) {
  return <AppShell>{children}</AppShell>;
}

export default function App() {
  const location = useLocation();
  const publicPage = location.pathname === '/login' || location.pathname === '/register';

  return (
    <div className={publicPage ? 'public-app' : 'private-app'}>
      <Routes>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route
          path="/employee"
          element={
            <ProtectedRoute allowedRoles={['employee']}>
              <PrivateLayout>
                <EmployeeDashboard />
              </PrivateLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/hr"
          element={
            <ProtectedRoute allowedRoles={['hr']}>
              <PrivateLayout>
                <HRDashboard />
              </PrivateLayout>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
