import { useEffect, useState } from "react";
import { listGatePasses, deleteGatePass } from "../lib/db";
import {
  AuthError,
  fetchGatePassList,
  fetchGatePassPhotos,
  deleteGatePassRemote,
  deleteGatePassPhoto,
  resolvePhotoUrl,
} from "../lib/api";
import ScreenHeader from "../components/ScreenHeader";
import searchGatePassImg from "../assets/search-gate-pass.png";
import {
  CheckIcon,
  CloseIcon,
  CloudIcon,
  DocumentIcon,
} from "../components/Icons";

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

  useEffect(() => {
    setFailed(false);
    setRetry(0);
  }, [url]);

  if (!url) return null;

  const src =
    retry === 0 ? url : `${url}${url.includes("?") ? "&" : "?"}_r=${retry}`;

  return (
    <div className="lightbox" onClick={onClose}>
      {failed ? (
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
      ) : (
        <img
          key={retry}
          src={src}
          alt="Full size"
          onClick={(e) => e.stopPropagation()}
          onError={() => setFailed(true)}
        />
      )}
      <button className="lightbox-close" onClick={onClose} aria-label="Close">
        <CloseIcon size={18} />
      </button>
    </div>
  );
}

const LOCAL_STAGE_DONE = { queued: 1, failed: 1, syncing: 2 };

export default function ViewGatePass() {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState("");
  const [openKey, setOpenKey] = useState(null);
  const [openPhotos, setOpenPhotos] = useState([]); // [{ photoId, url }]
  const [loadError, setLoadError] = useState("");
  const [lightboxUrl, setLightboxUrl] = useState(null);

  async function reload() {
    const local = await listGatePasses();

    let server = [];
    try {
      server = await fetchGatePassList();
      setLoadError("");
    } catch (err) {
      // AuthError already clears session + routes to login.
      if (err instanceof AuthError) return;
      // Keep local pending rows visible if the server list fails.
      setLoadError(err.message);
    }

    const serverRows = server.map((s) => ({
      key: `server-${s.gatePassId}`,
      source: "server",
      gatePassId: s.gatePassId,
      gatePassNo: s.gatePassNo,
      createdAt: s.createdAt,
      photoCount: s.photoCount,
      thumbUrl: resolvePhotoUrl(s.firstPhotoUrl),
      statusLabel: { text: "Submitted", cls: "good" },
      stagesDone: 2,
      editUsed: s.editUsed,
    }));

    // Hide local rows once synced (server row replaces them).
    const pendingRows = local
      .filter((l) => l.status !== "synced")
      .map((l) => ({
        key: `local-${l.localId}`,
        source: "local",
        localId: l.localId,
        gatePassNo: l.gatePassNo,
        createdAt: l.createdAt,
        photoCount: l.photos?.length || 0,
        photos: (l.photos || []).map((p, i) => ({
          key: p.id || `local-photo-${i}`,
          url: p.url || null,
        })),
        thumbUrl: l.photos?.[0]?.url || null,
        statusLabel: LOCAL_STATUS_LABEL[l.status] || LOCAL_STATUS_LABEL.queued,
        stagesDone: LOCAL_STAGE_DONE[l.status] || 0,
        editUsed: false,
      }));

    setRows(
      [...pendingRows, ...serverRows].sort(
        (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
      ),
    );
  }

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    reload();
    const interval = setInterval(reload, 4000);
    return () => clearInterval(interval);
  }, []);

  const filtered = rows.filter((r) => {
    if (!query) return true;
    const q = query.toLowerCase();
    const idText = (r.gatePassNo || r.localId || "").toLowerCase();
    const dateText = new Date(r.createdAt).toLocaleDateString().toLowerCase();
    return idText.includes(q) || dateText.includes(q);
  });

  async function handleToggle(row) {
    if (openKey === row.key) {
      setOpenKey(null);
      return;
    }
    setOpenKey(row.key);
    setOpenPhotos([]);
    if (row.source === "server") {
      try {
        setOpenPhotos(await fetchGatePassPhotos(row.gatePassId));
      } catch (err) {
        // AuthError already clears session + routes to login.
        if (err instanceof AuthError) return;
        setOpenPhotos([]);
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
            {rows.length === 0
              ? "No gate passes yet."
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
                      {row.source === "server"
                        ? openPhotos.map((photo) => (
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
                              <button
                                className="thumb-remove"
                                onClick={() => handleDeletePhoto(row, photo)}
                                aria-label="Delete this photo"
                              >
                                <CloseIcon size={12} />
                              </button>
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
                            ))}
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

      <Lightbox url={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </div>
  );
}
