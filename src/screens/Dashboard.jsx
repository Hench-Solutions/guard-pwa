import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countPending } from '../lib/db';
import { getSession, clearSession } from '../lib/session';
import GateEntry from '../components/illustrations/GateEntry';

export default function Dashboard() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(0);
  const session = getSession();
  const initial = (session?.name || '?').charAt(0).toUpperCase();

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
          <div className="avatar">{initial}</div>
          <div className="greet-text">
            <div className="hello">Welcome back,</div>
            <div className="name">{session?.name}</div>
          </div>
          <div className="bell">
            🔔
            {pending > 0 && <span className="dot" />}
          </div>
        </div>
        <div className="band-illustration">
          <GateEntry />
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
