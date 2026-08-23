import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './screens/Login';
import Dashboard from './screens/Dashboard';
import AddGatePass from './screens/AddGatePass';
import ViewGatePass from './screens/ViewGatePass';
import { isLoggedIn } from './lib/session';
import { startSyncLoop } from './lib/sync';
import './App.css';

function RequireAuth({ children }) {
  return isLoggedIn() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  useEffect(() => {
    // One background loop for the whole app lifetime — screens never
    // manage sync themselves, they just read status back from IndexedDB.
    return startSyncLoop();
  }, []);

  return (
    <BrowserRouter>
      <div className="phone-frame">
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <RequireAuth>
                <Dashboard />
              </RequireAuth>
            }
          />
          <Route
            path="/add"
            element={
              <RequireAuth>
                <AddGatePass />
              </RequireAuth>
            }
          />
          <Route
            path="/list"
            element={
              <RequireAuth>
                <ViewGatePass />
              </RequireAuth>
            }
          />
          <Route path="*" element={<Navigate to={isLoggedIn() ? '/dashboard' : '/login'} replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
