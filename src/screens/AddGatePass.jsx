import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createGatePass } from '../lib/db';
import { runSync } from '../lib/sync';
import ScreenHeader from '../components/ScreenHeader';
import addGatePassImg from '../assets/add-gate-pass.png';
import { CameraIcon, CheckIcon, GalleryIcon, PlusIcon } from '../components/Icons';

/**
 * Camera permission + live capture. Gallery uses <input type="file"> for iOS/Android libraries.
 */
async function probeCameraPermission() {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { state: 'unsupported' };
  }
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: 'camera' });
      return { state: status.state }; // granted | denied | prompt
    }
  } catch {
    // Firefox / Safari may reject Permissions.query for camera.
  }
  return { state: 'prompt' };
}

function stopStream(stream) {
  stream?.getTracks?.().forEach((t) => t.stop());
}

export default function AddGatePass() {
  const navigate = useNavigate();
  const galleryInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [photos, setPhotos] = useState([]); // { url, blob }
  const [saving, setSaving] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [camStatus, setCamStatus] = useState('idle'); // idle | requesting | ready | denied | error | unsupported
  const [camMessage, setCamMessage] = useState('');
  const online = navigator.onLine;

  const cleanupCamera = useCallback(() => {
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => cleanupCamera(), [cleanupCamera]);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || camStatus !== 'ready') return;
    video.srcObject = stream;
    video.play().catch(() => {});
  }, [camStatus]);

  async function addFiles(files) {
    // iOS often omits MIME type for HEIC/library picks — still accept those.
    const list = Array.from(files || []).filter((f) => !f.type || f.type.startsWith('image/'));
    if (!list.length) return;
    const next = await Promise.all(
      list.map(async (file) => {
        // Normalize to a concrete Blob so object URLs stay valid after the
        // <input> value is cleared (some WebViews invalidate the File handle).
    const next = [];
    for (const file of list) {
      try {
        const buffer = await file.arrayBuffer();
        const type = file.type && file.type.startsWith('image/') ? file.type : 'image/jpeg';
        const blob = new Blob([buffer], { type });
        return { url: URL.createObjectURL(blob), blob };
      }),
    );
    setPhotos((prev) => [...prev, ...next]);
        next.push({ url: URL.createObjectURL(blob), blob });
      } catch (err) {
        console.warn('[AddGatePass] arrayBuffer failed, falling back to raw file:', err);
        try {
          next.push({ url: URL.createObjectURL(file), blob: file });
        } catch {
          /* ignore */
        }
      }
    }
    if (next.length) {
      setPhotos((prev) => [...prev, ...next]);
    }
  }

  function handleGalleryChange(e) {
    const { files } = e.target;
    e.target.value = '';
    addFiles(files);
  async function handleGalleryChange(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    try {
      await addFiles(files);
    } catch (err) {
      console.error('[AddGatePass] Error processing gallery files:', err);
    } finally {
      e.target.value = '';
    }
  }

  function openPicker() {
    setPickerOpen(true);
  }

  function openGallery() {
    setPickerOpen(false);
    galleryInputRef.current?.click();
    if (pickerOpen) setPickerOpen(false);
    if (cameraOpen) closeCamera();
    // Defer so overlay teardown does not block the file picker.
    requestAnimationFrame(() => galleryInputRef.current?.click());
  }

  async function startCamera() {
    setPickerOpen(false);
    setCameraOpen(true);
    setCamStatus('requesting');
    setCamMessage('Vimpact Gate needs the camera to photograph gate-pass pages. Allow access when prompted.');

    const probe = await probeCameraPermission();
    if (probe.state === 'unsupported') {
      setCamStatus('unsupported');
      setCamMessage('This browser cannot open the camera. Use Gallery instead, or open the app on a phone.');
      return;
    }
    if (probe.state === 'denied') {
      setCamStatus('denied');
      setCamMessage(
        'Camera access is blocked. In your browser or system settings, allow Camera for this site, then tap Try again.',
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      streamRef.current = stream;
      setCamStatus('ready');
      setCamMessage('');
    } catch (err) {
      cleanupCamera();
      const denied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError';
      setCamStatus(denied ? 'denied' : 'error');
      setCamMessage(
        denied
          ? 'Camera permission was denied. Allow access in settings, or pick a photo from Gallery.'
          : 'Could not start the camera. Check that no other app is using it, then try again — or use Gallery.',
      );
    }
  }

  function closeCamera() {
    cleanupCamera();
    setCameraOpen(false);
    setCamStatus('idle');
    setCamMessage('');
  }

  async function captureFrame() {
    const video = videoRef.current;
    if (!video || camStatus !== 'ready') return;
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setPhotos((prev) => [...prev, { url, blob }]);
    closeCamera();
  }

  function removePhoto(index) {
    setPhotos((prev) => {
      const next = [...prev];
      const [removed] = next.splice(index, 1);
      if (removed?.url) URL.revokeObjectURL(removed.url);
      return next;
    });
  }

  async function handleSave() {
    if (photos.length === 0) return;
    setSaving(true);
    try {
      await createGatePass({ photos });
      runSync(); // background; do not await
      navigate('/dashboard');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="screen">
      <div className="top-band top-band-photo">
        <img src={addGatePassImg} className="band-bg" alt="Guard checking a gate pass against the delivered goods" />
        <div className="band-scrim" />
        <div className="band-content">
          <ScreenHeader
            light
            title={<>New Gate Pass <span className="mono muted-light">&middot; pending no.</span></>}
          />
        </div>
      </div>
      <div className="app-body">
        <div className="capture-card card-overlap">
          <p className="capture-lead">
            Photograph each gate-pass page, or choose existing photos from your gallery.
          </p>

          <div className="thumbrow">
            {photos.map((p, i) => (
              <div className="thumb-with-remove" key={p.url}>
                <img
                  src={p.url}
                  className="thumb-img"
                  alt={`page ${i + 1}`}
                  onError={(e) => {
                    e.currentTarget.classList.add('thumb-broken');
                    e.currentTarget.removeAttribute('src');
                  }}
                />
                <button
                  type="button"
                  className="thumb-remove"
                  aria-label={`Remove photo ${i + 1}`}
                  onClick={() => removePhoto(i)}
                >
                  ×
                </button>
              </div>
            ))}
            <button type="button" className="thumb-add" onClick={openPicker} aria-label="Add photo">
              <PlusIcon size={22} />
            </button>
          </div>

          <div className="capture-actions">
            <button type="button" className="btn ghost capture-choice btn-with-icon" onClick={startCamera}>
              <CameraIcon size={18} />
              Camera
            </button>
            <button type="button" className="btn ghost capture-choice btn-with-icon" onClick={openGallery}>
              <GalleryIcon size={18} />
              Gallery
            </button>
          </div>

          {photos.length > 0 && (
            <button
              type="button"
              className="btn primary capture-save btn-with-icon"
              disabled={saving}
              onClick={handleSave}
            >
              {saving ? 'Saving…' : (
                <>
                  <CheckIcon size={16} />
                  Save
                </>
              )}
            </button>
          )}

          <input
            id="gallery-file-input"
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            multiple
            style={{ display: 'none' }}
            style={{
              position: 'fixed',
              top: '-1000px',
              left: '-1000px',
              width: '1px',
              height: '1px',
              opacity: 0,
              pointerEvents: 'none',
            }}
            onChange={handleGalleryChange}
          />

          {!online && <div className="badge warn">Offline &middot; will queue on save</div>}
        </div>

        <div className="spacer" />
        <div className="sticky-actions">
          <button type="button" className="btn ghost" onClick={openPicker}>
            Add Another
          </button>
          <button
            type="button"
            className="btn primary btn-with-icon"
            disabled={photos.length === 0 || saving}
            onClick={handleSave}
          >
            {saving ? 'Saving…' : (
              <>
                <CheckIcon size={16} />
                Save
              </>
            )}
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div className="sheet-overlay" role="presentation" onClick={() => setPickerOpen(false)}>
          <div
            className="sheet"
            role="dialog"
            aria-labelledby="photo-source-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="photo-source-title">Add photo</h3>
            <p className="sheet-sub">Camera for a live shot, or Gallery for photos already on this device.</p>
            <button type="button" className="btn primary sheet-btn btn-with-icon" onClick={startCamera}>
              <CameraIcon size={18} />
              Use Camera
            </button>
            <button type="button" className="btn ghost sheet-btn btn-with-icon" onClick={openGallery}>
              <GalleryIcon size={18} />
              Choose from Gallery
            </button>
            <button type="button" className="btn ghost sheet-btn sheet-cancel" onClick={() => setPickerOpen(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {cameraOpen && (
        <div className="camera-overlay" role="dialog" aria-label="Camera capture">
          <div className="camera-stage">
            {camStatus === 'ready' ? (
              <video ref={videoRef} className="camera-video" playsInline muted autoPlay />
            ) : (
              <div className="camera-perm">
                <h3>
                  {camStatus === 'denied'
                    ? 'Camera blocked'
                    : camStatus === 'unsupported'
                      ? 'Camera unavailable'
                      : camStatus === 'error'
                        ? 'Camera error'
                        : 'Camera access'}
                </h3>
                <p>{camMessage}</p>
                {(camStatus === 'denied' || camStatus === 'error') && (
                  <button type="button" className="btn primary" onClick={startCamera}>
                    Try again
                  </button>
                )}
                <button type="button" className="btn ghost" onClick={openGallery}>
                  Use Gallery instead
                </button>
              </div>
            )}
          </div>
          <div className="camera-toolbar">
            <button type="button" className="btn ghost" onClick={closeCamera}>
              Close
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={camStatus !== 'ready'}
              onClick={captureFrame}
            >
              Capture
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
