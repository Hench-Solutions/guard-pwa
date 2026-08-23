import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createGatePass } from '../lib/db';
import { runSync } from '../lib/sync';
import ScreenHeader from '../components/ScreenHeader';
import TruckCheck from '../components/illustrations/TruckCheck';
import addGatePassImg from '../assets/add-gate-pass.png';

export default function AddGatePass() {
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const [photos, setPhotos] = useState([]); // { url, blob }
  const [saving, setSaving] = useState(false);
  const online = navigator.onLine;

  function handleFiles(e) {
    const files = Array.from(e.target.files || []);
    const next = files.map((file) => ({ url: URL.createObjectURL(file), blob: file }));
    setPhotos((prev) => [...prev, ...next]);
    e.target.value = ''; // allow re-selecting the same file
  }

  async function handleSave() {
    if (photos.length === 0) return;
    setSaving(true);
    try {
      await createGatePass({ photos });
      // Fire-and-forget: sync runs in the background, the guard doesn't wait on it.
      runSync();
      navigate('/dashboard');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="screen">
      <div className="top-band">
        <ScreenHeader
          light
          title={<>New Gate Pass <span className="mono muted-light">&middot; pending no.</span></>}
        />
        <div className="band-illustration">
          <TruckCheck />
        </div>
      </div>
      <div className="app-body">
        <div className="capture-card card-overlap">
          <div className="thumbrow">
            {photos.map((p, i) => (
              <img key={i} src={p.url} className="thumb-img" alt={`page ${i + 1}`} />
            ))}
            <button className="thumb-add" onClick={() => fileInputRef.current.click()}>
              +
            </button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            style={{ display: 'none' }}
            onChange={handleFiles}
          />

          {!online && <div className="badge warn">Offline &middot; will queue on save</div>}
        </div>

        {photos.length === 0 && (
          <img src={addGatePassImg} className="scene-img" alt="Guard checking a gate pass against the delivered goods" />
        )}

        <div className="spacer" />
        <div className="row-actions">
          <button className="btn ghost" onClick={() => fileInputRef.current.click()}>
            Add Another
          </button>
          <button
            className="btn primary"
            disabled={photos.length === 0 || saving}
            onClick={handleSave}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  );
}
