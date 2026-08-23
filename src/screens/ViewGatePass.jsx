import { useEffect, useState } from 'react';
import { listGatePasses, deleteGatePass, updateGatePass } from '../lib/db';
import ScreenHeader from '../components/ScreenHeader';
import SearchTrail from '../components/illustrations/SearchTrail';
import searchGatePassImg from '../assets/search-gate-pass.png';

const STATUS_LABEL = {
  queued: { text: 'Queued', cls: 'warn' },
  syncing: { text: 'Syncing', cls: 'warn' },
  synced: { text: 'Matched', cls: 'good' },
  failed: { text: 'Retrying', cls: 'crit' },
};

// Stage 1: photo captured on device. Stage 2: reached the middleware.
// Stage 3: matched against BUSY. Echoes the reference app's route tracker.
const STAGE_DONE = {
  queued: 1,
  failed: 1,
  syncing: 2,
  synced: 3,
};

function Tracker({ status }) {
  const done = STAGE_DONE[status] || 0;
  return (
    <div className="tracker">
      <span className={`stage ${done >= 1 ? 'done' : ''}`}>📄</span>
      <span className={`bar ${done >= 2 ? 'done' : ''}`} />
      <span className={`stage ${done >= 2 ? 'done' : ''}`}>☁️</span>
      <span className={`bar ${done >= 3 ? 'done' : ''}`} />
      <span className={`stage ${done >= 3 ? 'done' : ''}`}>✅</span>
    </div>
  );
}

export default function ViewGatePass() {
  const [entries, setEntries] = useState([]);
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(null);

  async function reload() {
    setEntries(await listGatePasses());
  }

  useEffect(() => {
    reload();
    const interval = setInterval(reload, 4000);
    return () => clearInterval(interval);
  }, []);

  const filtered = entries.filter((e) => {
    if (!query) return true;
    const q = query.toLowerCase();
    const idText = (e.gatePassNo || e.localId).toLowerCase();
    const dateText = new Date(e.createdAt).toLocaleDateString().toLowerCase();
    return idText.includes(q) || dateText.includes(q);
  });

  async function handleDelete(entry) {
    if (entry.editUsed) return;
    if (!window.confirm('Delete this gate pass? This is your one allowed correction.')) return;
    await deleteGatePass(entry.localId);
    setOpenId(null);
    reload();
  }

  async function handleRemovePhoto(entry, index) {
    if (entry.editUsed) return;
    const nextPhotos = entry.photos.filter((_, i) => i !== index);
    await updateGatePass(entry.localId, { photos: nextPhotos, editUsed: true });
    reload();
  }

  return (
    <div className="screen">
      <div className="top-band">
        <ScreenHeader light title="Gate Pass History" />
        <div className="band-illustration">
          <SearchTrail />
        </div>
      </div>
      <div className="app-body">
        <input
          className="field card-overlap"
          placeholder="Search date / gate pass no."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {filtered.length === 0 && (
          <>
            <p className="hint">{entries.length === 0 ? 'No gate passes yet.' : 'No matches for that search.'}</p>
            <img src={searchGatePassImg} className="scene-img" alt="Searching a gate pass by its number on a phone" />
          </>
        )}

        <div className="list">
          {filtered.map((entry) => {
            const status = STATUS_LABEL[entry.status] || STATUS_LABEL.queued;
            const isOpen = openId === entry.localId;
            return (
              <div key={entry.localId} className="row-card-full">
                <button
                  className="row-card-head"
                  onClick={() => setOpenId(isOpen ? null : entry.localId)}
                >
                  {entry.photos[0] && (
                    <img src={entry.photos[0].url} className="thumb-img small" alt="" />
                  )}
                  <div className="rt">
                    <span className="id">{entry.gatePassNo || 'Pending…'}</span>
                    <span className="muted">
                      {new Date(entry.createdAt).toLocaleDateString()} &middot;{' '}
                      {entry.photos.length} photo{entry.photos.length > 1 ? 's' : ''}
                    </span>
                  </div>
                  <span className={`badge ${status.cls}`}>{status.text}</span>
                </button>

                {isOpen && (
                  <div className="row-card-detail">
                    <Tracker status={entry.status} />
                    <div className="thumbrow">
                      {entry.photos.map((p, i) => (
                        <div key={i} className="thumb-with-remove">
                          <img src={p.url} className="thumb-img" alt={`page ${i + 1}`} />
                          {!entry.editUsed && (
                            <button
                              className="thumb-remove"
                              onClick={() => handleRemovePhoto(entry, i)}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    {entry.editUsed ? (
                      <p className="footnote">Correction already used for this entry.</p>
                    ) : (
                      <button className="btn ghost small" onClick={() => handleDelete(entry)}>
                        Delete entry (one-time)
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
