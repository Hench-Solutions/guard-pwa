import { useEffect } from "react";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";

import { AUTH_EXPIRED_EVENT, isLoggedIn } from "./lib/session";
import { startSyncLoop } from "./lib/sync";
import AddGatePass from "./screens/AddGatePass";
import Dashboard from "./screens/Dashboard";
import Login from "./screens/Login";
import ViewGatePass from "./screens/ViewGatePass";

import "./App.css";

// An old token still opens the app, so a guard with no network can keep
// capturing. The server's 401 is what asks for the PIN again.
function RequireAuth({ children }) {
  if (isLoggedIn()) return children;
  const notice = "Please log in again. Saved photos upload after you sign in.";
  return <Navigate to="/login" replace state={{ notice }} />;
}

function AuthExpiryWatcher() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => {
    function onExpired(e) {
      // Photos not yet saved would be lost. Leaving /add asks for sign-in.
      if (pathname === "/add") return;
      const notice =
        e?.detail?.reason || "Session expired. Please log in again.";
      navigate("/login", { replace: true, state: { notice } });
    }
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, [navigate, pathname]);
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
