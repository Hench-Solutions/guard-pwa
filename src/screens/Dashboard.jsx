import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countPending } from '../lib/db';
import { getSession, clearSession } from '../lib/session';
import dashboardImg from '../assets/dashboard.png';

function ProfileIcon() {
  return (
    <svg viewBox="0 0 40 40" width="26" height="26" role="img" aria-label="Profile">
      <circle cx="20" cy="14" r="7" fill="#fff" opacity="0.9" />
      <path d="M6 35c1.5-9 8-13 14-13s12.5 4 14 13" fill="#fff" opacity="0.9" />
    </svg>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(0);
  const session = getSession();

  useEffect(() => {
    let mounted = true;
    countPending().then((n) => mounted && setPending(n));
    const interval = setInterval(() => {
      countPending().then((n) => mounted && setPending(n));
    }, 4000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="screen">
      <div className="top-band">
        <div className="greet-row">
          <div className="avatar">
            <ProfileIcon />
          </div>
          <div className="greet-text">
            <div className="hello">Welcome back,</div>
            <div className="name">{session?.name}</div>
            <span className="greet-underline" />
          </div>
          <div className="bell">
            🔔
            {pending > 0 && <span className="dot" />}
          </div>
        </div>
        <div className="band-illustration">
          <img src={dashboardImg} className="band-photo-contain" alt="Vimpact Care Gate Pass app preview" />
        </div>
      </div>
      <div className="app-body">
        <div className="stat-card card-overlap">
          <span className="label">Waiting to sync</span>
          <span className="value">{pending}</span>
          <span className="sub">
            {pending > 0 ? 'Uploading in the background — no action needed' : 'All caught up'}
          </span>
        </div>

        <div className="tile-row">
          <button className="tile tile-blue" onClick={() => navigate('/add')}>
            <span className="icon-badge">📷</span>
            <span className="tile-label">Add Gate Pass</span>
          </button>
          <button className="tile tile-orange" onClick={() => navigate('/list')}>
            <span className="icon-badge">🗂️</span>
            <span className="tile-label">View Gate Pass</span>
          </button>
        </div>

        <div className="spacer" />
        <p className="footnote">
          {session?.gate}
          {' · '}
          <button
            className="linklike"
            onClick={() => {
              clearSession();
              navigate('/login');
            }}
          >
            Log out
          </button>
        </p>
      </div>
    </div>
  );
}
