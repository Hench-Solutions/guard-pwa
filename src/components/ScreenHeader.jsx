import { useNavigate } from 'react-router-dom';

// Every screen except Login uses this — a guard mid-shift needs to be
// able to back out of a screen or jump home without hunting for a
// system back gesture that PWAs don't reliably expose.
// `light` renders the nav circles and title for use on the colored
// top-band (translucent white), matching how Dashboard's bell sits on
// its band — used by any screen that adopts the Dashboard-style header.
export default function ScreenHeader({ title, showBack = true, showHome = true, light = false }) {
  const navigate = useNavigate();
  const btnClass = `nav-btn${light ? ' nav-btn-light' : ''}`;
  return (
    <div className={`app-header nav-header${light ? ' nav-header-light' : ''}`}>
      {showBack ? (
        <button className={btnClass} onClick={() => navigate(-1)} aria-label="Back">
          &larr;
        </button>
      ) : (
        <span className={`${btnClass} placeholder`} />
      )}
      <span className="nav-title">{title}</span>
      {showHome ? (
        <button className={btnClass} onClick={() => navigate('/dashboard')} aria-label="Home">
          &#8962;
        </button>
      ) : (
        <span className={`${btnClass} placeholder`} />
      )}
    </div>
  );
}
