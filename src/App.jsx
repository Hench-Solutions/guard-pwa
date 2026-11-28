import { useEffect } from "react";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";

import {
  AUTH_EXPIRED_EVENT,
  expireSession,
  isLoggedIn,
  isSessionTokenFresh,
} from "./lib/session";
import { startSyncLoop } from "./lib/sync";
import AddGatePass from "./screens/AddGatePass";
import Dashboard from "./screens/Dashboard";
import Login from "./screens/Login";
import ViewGatePass from "./screens/ViewGatePass";

import "./App.css";

function RequireAuth({ children }) {
  if (!isLoggedIn()) {
    return <Navigate to="/login" replace />;
  }
  if (!isSessionTokenFresh()) {
    expireSession("Session expired. Please log in again.");
    return (
      <Navigate
        to="/login"
        replace
        state={{ notice: "Session expired. Please log in again." }}
      />
    );
  }
  return children;
}

function AuthExpiryWatcher() {
  const navigate = useNavigate();
  useEffect(() => {
    function onExpired(e) {
      const notice =
        e?.detail?.reason || "Session expired. Please log in again.";
      navigate("/login", { replace: true, state: { notice } });
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [navigate]);
  return null;
}

export default function App() {
  useEffect(() => {
    return startSyncLoop();
  }, []);

  return (
    <BrowserRouter>
      <div className="phone-frame">
        <AuthExpiryWatcher />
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
          <Route
            path="*"
            element={
              <Navigate to={isLoggedIn() ? "/dashboard" : "/login"} replace />
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
