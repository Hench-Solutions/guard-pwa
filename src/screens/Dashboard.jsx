import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { countPending } from '../lib/db';
import { getSession, clearSession } from '../lib/session';
import ScreenHeader from '../components/ScreenHeader';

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
      <ScreenHeader title="Vimpact Care · Gate" showBack={false} showHome={false} />
      <div className="app-body">
        {pending > 0 && (
          <div className="banner">
            {pending} {pending === 1 ? 'photo set' : 'photo sets'} waiting to sync
          </div>
        )}
        <button className="btn primary big" onClick={() => navigate('/add')}>
          + Add Gate Pass
        </button>
        <button className="btn ghost big" onClick={() => navigate('/list')}>
          View Gate Pass
        </button>
        <div className="spacer" />
        <p className="footnote">
          Logged in as {session?.name} &middot; {session?.gate}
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
