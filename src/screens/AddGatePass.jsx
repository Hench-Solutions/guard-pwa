import { useCallback, useEffect, useId, useRef, useState } from "react";

import { useNavigate } from "react-router-dom";

import addGatePassImg from "../assets/add-gate-pass.jpg";
import {
  CameraIcon,
  CheckIcon,
  GalleryIcon,
  PlusIcon,
} from "../components/Icons";
import ScreenHeader from "../components/ScreenHeader";
import { createGatePass } from "../lib/db";
import { canvasToJpeg, readAsDataURL, toUploadJpeg } from "../lib/image";
import { getSession } from "../lib/session";
import { runSync } from "../lib/sync";

const MAX_PHOTOS = 20; // the API's limit for one gate pass

/**
 * Camera permission + live capture. Gallery uses <input type="file"> for iOS/Android libraries.
 */
async function probeCameraPermission() {
  if (!navigator.mediaDevices?.getUserMedia) {
    return { state: "unsupported" };
  }
  try {
    if (navigator.permissions?.query) {
      const status = await navigator.permissions.query({ name: "camera" });
      return { state: status.state }; // granted | denied | prompt
    }
  } catch {
    // Firefox / Safari may reject Permissions.query for camera.
  }
  return { state: "prompt" };
}

function stopStream(stream) {
  stream?.getTracks?.().forEach((t) => t.stop());
}

function isImageFile(file) {
  if (!file) return false;
  if (!file.type || file.type.startsWith("image/")) return true;
  const name = (file.name || "").toLowerCase();
  return /\.(jpe?g|png|webp|gif|bmp|heic|heif|svg|avif)$/i.test(name);
}

function getEffectiveMimeType(file) {
  if (file.type && file.type.startsWith("image/")) return file.type;
  const name = (file.name || "").toLowerCase();
  if (name.endsWith(".png")) return "image/png";
  if (name.endsWith(".webp")) return "image/webp";
  if (name.endsWith(".gif")) return "image/gif";
  if (name.endsWith(".heic") || name.endsWith(".heif")) return "image/heic";
  return "image/jpeg";
}

/** A data URL preview stays valid in state and storage, unlike a blob: URL. */
async function toPhoto(blob) {
  return { id: photoId(), url: await readAsDataURL(blob), blob };
}

function photoId() {
  return `photo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export default function AddGatePass() {
  const navigate = useNavigate();
  // Fixed when the screen opens, so photos stay with the guard who took them.
  const [guardId] = useState(() => getSession()?.guardId);
  const galleryInputId = useId();
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [photos, setPhotos] = useState([]); // { id, url, blob }
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(""); // shown to the guard
  // Sync guard: disabled={saving} only applies after re-render; without this,
  // a double-tap (or both Save buttons) can queue two IndexedDB rows.
  const savingRef = useRef(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [camStatus, setCamStatus] = useState("idle"); // idle | requesting | ready | denied | error | unsupported
  const [camMessage, setCamMessage] = useState("");
  const [online, setOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const capturingRef = useRef(false);
  const cameraRunRef = useRef(0); // moves on each time the camera is shut
  const full = photos.length >= MAX_PHOTOS;

  const cleanupCamera = useCallback(() => {
    cameraRunRef.current += 1;
    stopStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => () => cleanupCamera(), [cleanupCamera]);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream || camStatus !== "ready") return;
    video.srcObject = stream;
    video.play().catch(() => {});
  }, [camStatus]);

  async function addFiles(files) {
    const list = Array.from(files || []).filter(isImageFile);
    if (!list.length) return;

    setProblem("");
    const next = [];
    for (const file of list) {
      try {
        // Copy the bytes out of the <input> first: clearing it invalidates the
        // File on iOS and some WebViews.
        const copy = new Blob([await file.arrayBuffer()], {
          type: getEffectiveMimeType(file),
        });
        // Resized once here, so the phone stores and uploads the small version.
        next.push(await toPhoto(await toUploadJpeg(copy)));
      } catch (err) {
        console.error(
          "[AddGatePass] Could not read gallery file:",
          file?.name,
          err,
        );
      }
    }

    if (next.length) {
      setPhotos((prev) => [...prev, ...next].slice(0, MAX_PHOTOS));
    }
    if (next.length < list.length) {
      setProblem(
        "Some photos could not be read. Use the camera, or choose JPG photos.",
      );
    } else if (photos.length + next.length > MAX_PHOTOS) {
      setProblem(
        `A gate pass takes ${MAX_PHOTOS} photos. The rest were not added.`,
      );
    }
  }

  async function handleGalleryChange(e) {
    // Snapshot FileList before any await — do not clear the input until
    // bytes are copied into detached Blobs / data URLs.
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    // Close overlays after the pick (label click must not race setState).
    setPickerOpen(false);
    if (cameraOpen) {
      cleanupCamera();
      setCameraOpen(false);
      setCamStatus("idle");
      setCamMessage("");
    }

    try {
      await addFiles(files);
    } catch (err) {
      console.error("[AddGatePass] Error processing gallery files:", err);
    } finally {
      e.target.value = "";
    }
  }

  function openPicker() {
    setPickerOpen(true);
  }

  async function startCamera() {
    setPickerOpen(false);
    setCameraOpen(true);
    setCamStatus("requesting");
    setCamMessage(
      "Vimpact Gate needs the camera to photograph gate-pass pages. Allow access when prompted.",
    );

    const run = cameraRunRef.current;
    const probe = await probeCameraPermission();
    if (run !== cameraRunRef.current) return;
    if (probe.state === "unsupported") {
      setCamStatus("unsupported");
      setCamMessage(
        "This browser cannot open the camera. Use Gallery instead, or open the app on a phone.",
      );
      return;
    }
    if (probe.state === "denied") {
      setCamStatus("denied");
      setCamMessage(
        "Camera access is blocked. In your browser or system settings, allow Camera for this site, then tap Try again.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      // Closed while the camera was starting.
      if (run !== cameraRunRef.current) return stopStream(stream);
      streamRef.current = stream;
      setCamStatus("ready");
      setCamMessage("");
    } catch (err) {
      if (run !== cameraRunRef.current) return;
      cleanupCamera();
      const denied =
        err?.name === "NotAllowedError" ||
        err?.name === "PermissionDeniedError";
      setCamStatus(denied ? "denied" : "error");
      setCamMessage(
        denied ?
          "Camera permission was denied. Allow access in settings, or pick a photo from Gallery."
        : "Could not start the camera. Check that no other app is using it, then try again — or use Gallery.",
      );
    }
  }

  function closeCamera() {
    cleanupCamera();
    setCameraOpen(false);
    setCamStatus("idle");
    setCamMessage("");
  }

  async function captureFrame() {
    const video = videoRef.current;
    if (!video || camStatus !== "ready" || capturingRef.current) return;
    const w = video.videoWidth;
    const h = video.videoHeight;
    // Avoid black frames before the first video frame is available.
    if (!w || !h) return;

    capturingRef.current = true;
    setProblem("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(video, 0, 0, w, h);
      const photo = await toPhoto(
        await toUploadJpeg(await canvasToJpeg(canvas)),
      );
      setPhotos((prev) => [...prev, photo]);
      closeCamera();
    } catch (err) {
      console.error("[AddGatePass] Capture failed:", err);
      closeCamera(); // the message is on the screen behind the camera
      setProblem("Could not take the photo. Please try again.");
    } finally {
      capturingRef.current = false;
    }
  }

  function removePhoto(index) {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (photos.length === 0 || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setProblem("");
    try {
      await createGatePass({ photos, guardId });
      runSync(); // background; do not await
      navigate("/dashboard");
    } catch (err) {
      console.error("[AddGatePass] Save failed:", err);
      setProblem(
        "Could not save on this phone. Free up some storage and try again. Your photos are still here.",
      );
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }

  const galleryInput = (
    <input
      id={galleryInputId}
      type="file"
      accept="image/*,.heic,.heif,image/heic,image/heif"
      multiple
      className="gallery-file-input"
      disabled={full}
      onChange={handleGalleryChange}
    />
  );

  return (
    <div className="screen">
      <div className="top-band top-band-photo">
        <img
          src={addGatePassImg}
          className="band-bg"
          alt="Guard checking a gate pass against the delivered goods"
        />
        <div className="band-scrim" />
        <div className="band-content">
          <ScreenHeader
            light
            title={
              <>
                New Gate Pass{" "}
                <span className="mono muted-light">&middot; pending no.</span>
              </>
            }
          />
        </div>
      </div>
      <div className="app-body">
        <div className="capture-card card-overlap">
          <p className="capture-lead">
            Photograph each gate-pass page, or choose existing photos from your
            gallery.
          </p>

          <div className="thumbrow">
            {photos.map((p, i) => (
              <div className="thumb-with-remove" key={p.id || p.url}>
                <img
                  src={p.url}
                  className="thumb-img"
                  alt={`page ${i + 1}`}
                  onError={(e) => {
                    console.warn("[AddGatePass] Thumb failed to load");
                    e.currentTarget.classList.add("thumb-broken");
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
            {!full && (
              <button
                type="button"
                className="thumb-add"
                onClick={openPicker}
                aria-label="Add photo"
              >
                <PlusIcon size={22} />
              </button>
            )}
          </div>

          <div className="capture-actions">
            <button
              type="button"
              className="btn ghost capture-choice btn-with-icon"
              onClick={startCamera}
              disabled={full}
            >
              <CameraIcon size={18} />
              Camera
            </button>
            {/* Native <label> activation is more reliable than input.click()
                after React overlay setState (web + mobile). */}
            <label
              htmlFor={galleryInputId}
              className="btn ghost capture-choice btn-with-icon"
            >
              <GalleryIcon size={18} />
              Gallery
            </label>
          </div>

          {galleryInput}

          {full && (
            <p className="hint">{MAX_PHOTOS} photos added, the most allowed.</p>
          )}

          {problem && (
            <p className="error" role="alert">
              {problem}
            </p>
          )}

          {!online && (
            <div className="badge warn">Offline &middot; will sync on save</div>
          )}
        </div>

        <div className="spacer" />
        <div className="sticky-actions">
          <button
            type="button"
            className="btn ghost"
            onClick={openPicker}
            disabled={full}
          >
            Add Another
          </button>
          <button
            type="button"
            className="btn primary btn-with-icon"
            disabled={photos.length === 0 || saving}
            onClick={handleSave}
          >
            {saving ?
              "Saving…"
            : <>
                <CheckIcon size={16} />
                Save
              </>
            }
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div
          className="sheet-overlay"
          role="presentation"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="sheet"
            role="dialog"
            aria-labelledby="photo-source-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="photo-source-title">Add photo</h3>
            <p className="sheet-sub">
              Camera for a live shot, or Gallery for photos already on this
              device.
            </p>
            <button
              type="button"
              className="btn primary sheet-btn btn-with-icon"
              onClick={startCamera}
            >
              <CameraIcon size={18} />
              Use Camera
            </button>
            <label
              htmlFor={galleryInputId}
              className="btn ghost sheet-btn btn-with-icon"
            >
              <GalleryIcon size={18} />
              Choose from Gallery
            </label>
            <button
              type="button"
              className="btn ghost sheet-btn sheet-cancel"
              onClick={() => setPickerOpen(false)}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {cameraOpen && (
        <div
          className="camera-overlay"
          role="dialog"
          aria-label="Camera capture"
        >
          <div className="camera-stage">
            {camStatus === "ready" ?
              <video
                ref={videoRef}
                className="camera-video"
                playsInline
                muted
                autoPlay
              />
            : <div className="camera-perm">
                <h3>
                  {camStatus === "denied" ?
                    "Camera blocked"
                  : camStatus === "unsupported" ?
                    "Camera unavailable"
                  : camStatus === "error" ?
                    "Camera error"
                  : "Camera access"}
                </h3>
                <p>{camMessage}</p>
                {(camStatus === "denied" || camStatus === "error") && (
                  <button
                    type="button"
                    className="btn primary"
                    onClick={startCamera}
                  >
                    Try again
                  </button>
                )}
                <label
                  htmlFor={galleryInputId}
                  className="btn ghost"
                  style={{ display: "inline-flex" }}
                >
                  Use Gallery instead
                </label>
              </div>
            }
          </div>
          <div className="camera-toolbar">
            <button type="button" className="btn ghost" onClick={closeCamera}>
              Close
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={camStatus !== "ready"}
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
