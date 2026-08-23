import { useNavigate } from 'react-router-dom';

// Every screen except Login uses this — a guard mid-shift needs to be
// able to back out of a screen or jump home without hunting for a
// system back gesture that PWAs don't reliably expose.
export default function ScreenHeader({ title, showBack = true, showHome = true }) {
  const navigate = useNavigate();
  return (
    <div className="app-header nav-header">
      {showBack ? (
        <button className="nav-btn" onClick={() => navigate(-1)} aria-label="Back">
          &larr;
        </button>
      ) : (
        <span className="nav-btn placeholder" />
      )}
      <span className="nav-title">{title}</span>
      {showHome ? (
        <button className="nav-btn" onClick={() => navigate('/dashboard')} aria-label="Home">
          &#8962;
        </button>
      ) : (
        <span className="nav-btn placeholder" />
      )}
    </div>
  );
}
