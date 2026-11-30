import { useCallback, useEffect, useRef, useState } from "react";

import searchGatePassImg from "../assets/search-gate-pass.jpg";
import {
  CheckIcon,
  CloseIcon,
  CloudIcon,
  DocumentIcon,
} from "../components/Icons";
import ScreenHeader from "../components/ScreenHeader";
import {
  AuthError,
  deleteGatePassPhoto,
  deleteGatePassRemote,
  fetchGatePassList,
  fetchGatePassPhotos,
  resolvePhotoUrl,
} from "../lib/api";
import { deleteGatePass, listGatePasses } from "../lib/db";
import { getSession } from "../lib/session";

const LOCAL_STATUS_LABEL = {
  queued: { text: "Queued", cls: "warn" },
  syncing: { text: "Syncing", cls: "warn" },
  failed: { text: "Retrying", cls: "crit" },
  // Auth failures stay queued until re-login (see sync.js).
};

// Stages: 1 device → 2 server → 3 BUSY match (not built; server rows stay at 2/3).
function Tracker({ stagesDone }) {
  return (
    <div className="tracker" aria-hidden="true">
      <span className={`stage ${stagesDone >= 1 ? "done" : ""}`}>
        <DocumentIcon size={12} />
      </span>
      <span className={`bar ${stagesDone >= 2 ? "done" : ""}`} />
      <span className={`stage ${stagesDone >= 2 ? "done" : ""}`}>
        <CloudIcon size={12} />
      </span>
      <span className={`bar ${stagesDone >= 3 ? "done" : ""}`} />
      <span className={`stage ${stagesDone >= 3 ? "done" : ""}`}>
        <CheckIcon size={12} />
      </span>
    </div>
  );
}

function Lightbox({ url, onClose }) {
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  if (!url) return null;

  const src =
    retry === 0 ? url : `${url}${url.includes("?") ? "&" : "?"}_r=${retry}`;

  return (
    <div className="lightbox" onClick={onClose}>
      {failed ?
        <div className="lightbox-empty" onClick={(e) => e.stopPropagation()}>
          <p>Image unavailable</p>
          <button
            type="button"
            className="btn ghost small"
            onClick={() => {
              setFailed(false);
              setRetry((n) => n + 1);
            }}
          >
            Try again
          </button>
        </div>
      : <img
          key={retry}
          src={src}
          alt="Full size"
          onClick={(e) => e.stopPropagation()}
          onError={() => setFailed(true)}
        />
      }
      <button className="lightbox-close" onClick={onClose} aria-label="Close">
        <CloseIcon size={18} />
      </button>
    </div>
  );
}

const LOCAL_STAGE_DONE = { queued: 1, failed: 1, syncing: 2 };

const LOCAL_REFRESH_MS = 4000;
const SERVER_REFRESH_MS = 30000;

const toLocalRow = (record) => ({
  key: `local-${record.localId}`,
  source: "local",
  localId: record.localId,
  gatePassNo: null,
  createdAt: record.createdAt,
  photoCount: record.photos?.length || 0,
  photos: (record.photos || []).map((p, i) => ({
    key: p.id || `local-photo-${i}`,
    url: p.url || null,
  })),
  thumbUrl: record.photos?.[0]?.url || null,
  statusLabel: LOCAL_STATUS_LABEL[record.status] || LOCAL_STATUS_LABEL.queued,
  stagesDone: LOCAL_STAGE_DONE[record.status] || 0,
});

const toServerRow = (pass) => ({
  key: `server-${pass.gatePassId}`,
  source: "server",
  gatePassId: pass.gatePassId,
  gatePassNo: pass.gatePassNo,
  createdAt: pass.createdAt,
  photoCount: pass.photoCount,
  thumbUrl: resolvePhotoUrl(pass.firstPhotoUrl),
  statusLabel: { text: "Submitted", cls: "good" },
  stagesDone: 2,
});

export default function ViewGatePass() {
  const [guardId] = useState(() => getSession()?.guardId);
  const [localRows, setLocalRows] = useState([]);
  const [serverRows, setServerRows] = useState([]);
  const [query, setQuery] = useState("");
  const [openKey, setOpenKey] = useState(null);
  const [openPhotos, setOpenPhotos] = useState([]); // [{ photoId, url }]
  const [loadError, setLoadError] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState(null);
  const pendingRef = useRef(0);
  const openKeyRef = useRef(null); // the row whose photos are wanted

  const loadServer = useCallback(async () => {
    try {
      const next = (await fetchGatePassList()).map(toServerRow);
      // Each reply has new signed links. Keep the old thumbnail when nothing
      // changed, so the phone does not download it again.
      setServerRows((prev) =>
        next.map((row) => {
          const old = prev.find((p) => p.key === row.key);
          return old?.photoCount === row.photoCount ?
              { ...row, thumbUrl: old.thumbUrl }
            : row;
        }),
      );
      setLoadError("");
    } catch (err) {
      // AuthError already clears the session and routes to login.
      // Otherwise keep showing what is on this device.
      if (!(err instanceof AuthError)) setLoadError(err.message);
    }
  }, []);

  const loadLocal = useCallback(async () => {
    const queued = await listGatePasses(guardId);
    setLocalRows(queued.map(toLocalRow));
    // Something finished uploading, so the server list has changed.
    if (queued.length < pendingRef.current) loadServer();
    pendingRef.current = queued.length;
  }, [guardId, loadServer]);

  const reload = () => Promise.all([loadLocal(), loadServer()]);

  useEffect(() => {
    // Every load runs from a timer, the first one straight away.
    const first = setTimeout(() => {
      loadLocal();
      loadServer();
    });
    const local = setInterval(loadLocal, LOCAL_REFRESH_MS);
    const server = setInterval(loadServer, SERVER_REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(local);
      clearInterval(server);
    };
  }, [loadLocal, loadServer]);

  const rows = [...localRows, ...serverRows].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );

  const filtered = rows.filter((r) => {
    if (!query) return true;
    const q = query.toLowerCase();
    const idText = (r.gatePassNo || r.localId || "").toLowerCase();
    const dateText = new Date(r.createdAt).toLocaleDateString().toLowerCase();
    return idText.includes(q) || dateText.includes(q);
  });

  async function handleToggle(row) {
    if (openKey === row.key) {
      openKeyRef.current = null;
      setOpenKey(null);
      return;
    }
    openKeyRef.current = row.key;
    setOpenKey(row.key);
    setOpenPhotos([]);
    if (row.source === "server") {
      try {
        const photos = await fetchGatePassPhotos(row.gatePassId);
        // A late reply must not put these photos under another entry.
        if (openKeyRef.current === row.key) setOpenPhotos(photos);
      } catch {
        // The list stays empty. AuthError has already routed to login.
      }
    }
  }

  async function handleDelete(row) {
    if (!window.confirm("Delete this gate pass?")) return;
    try {
      if (row.source === "server") {
        await deleteGatePassRemote(row.gatePassId);
      } else {
        await deleteGatePass(row.localId);
      }
      setOpenKey(null);
      reload();
    } catch (err) {
      alert(err.message);
    }
  }

  async function handleDeletePhoto(row, photo) {
    if (!window.confirm("Delete this photo?")) return;
    try {
      await deleteGatePassPhoto(row.gatePassId, photo.photoId);
      setOpenPhotos((prev) => prev.filter((p) => p.photoId !== photo.photoId));
      reload();
    } catch (err) {
      alert(err.message);
    }
  }

  return (
    <div className="screen">
      <div className="top-band top-band-photo">
        <img
          src={searchGatePassImg}
          className="band-bg"
          alt="Searching a gate pass by its number on a phone"
        />
        <div className="band-scrim" />
        <div className="band-content">
          <ScreenHeader light title="Gate Pass History" />
        </div>
      </div>
      <div className="app-body">
        <input
          className="field card-overlap"
          placeholder="Search date / gate pass no."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        {loadError && (
          <p className="error">
            {loadError} &middot; showing what's on this device.
          </p>
        )}

        {filtered.length === 0 && (
          <p className="hint">
            {rows.length === 0 ?
              "No gate passes yet."
            : "No matches for that search."}
          </p>
        )}

        <div className="list">
          {filtered.map((row) => {
            const isOpen = openKey === row.key;
            return (
              <div key={row.key} className="row-card-full">
                <button
                  className="row-card-head"
                  onClick={() => handleToggle(row)}
                >
                  {row.thumbUrl && (
                    <img
                      src={row.thumbUrl}
                      className="thumb-img small"
                      alt=""
                      onError={(e) => {
                        e.currentTarget.classList.add("thumb-broken");
                      }}
                    />
                  )}
                  <div className="rt">
                    <span className="id">{row.gatePassNo || "Pending…"}</span>
                    <span className="muted">
                      {new Date(row.createdAt).toLocaleDateString()} &middot;{" "}
                      {row.photoCount} photo
                      {row.photoCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <span className={`badge ${row.statusLabel.cls}`}>
                    {row.statusLabel.text}
                  </span>
                </button>

                {isOpen && (
                  <div className="row-card-detail">
                    <Tracker stagesDone={row.stagesDone} />
                    <div className="thumbrow">
                      {row.source === "server" ?
                        openPhotos.map((photo) => (
                          <div
                            key={photo.photoId}
                            className="thumb-with-remove"
                          >
                            <img
                              src={photo.url}
                              className="thumb-img"
                              alt="Gate pass page"
                              onClick={() => setLightboxUrl(photo.url)}
                              onError={(e) => {
                                e.currentTarget.classList.add("thumb-broken");
                              }}
                            />
                            {/* The last photo stays: delete the whole entry instead. */}
                            {openPhotos.length > 1 && (
                              <button
                                className="thumb-remove"
                                onClick={() => handleDeletePhoto(row, photo)}
                                aria-label="Delete this photo"
                              >
                                <CloseIcon size={12} />
                              </button>
                            )}
                          </div>
                        ))
                      : (row.photos || [])
                          .filter((p) => p.url)
                          .map((photo, i) => (
                            <img
                              key={photo.key}
                              src={photo.url}
                              className="thumb-img"
                              alt={`page ${i + 1}`}
                              onClick={() => setLightboxUrl(photo.url)}
                              onError={(e) => {
                                e.currentTarget.classList.add("thumb-broken");
                              }}
                            />
                          ))
                      }
                    </div>
                    <button
                      className="btn ghost small"
                      onClick={() => handleDelete(row)}
                    >
                      Delete entry
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* A new key per photo gives each one a fresh failed/retry state. */}
      <Lightbox
        key={lightboxUrl}
        url={lightboxUrl}
        onClose={() => setLightboxUrl(null)}
      />
    </div>
  );
}
