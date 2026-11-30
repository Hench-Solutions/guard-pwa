import { useEffect, useState } from "react";

import { useNavigate } from "react-router-dom";

import dashboardImg from "../assets/dashboard.jpg";
import addGatePassTile from "../assets/icons/tile-add-gate-pass.png";
import viewGatePassTile from "../assets/icons/tile-view-gate-pass.png";
import { BellIcon } from "../components/Icons";
import { listGatePasses } from "../lib/db";
import { clearSession, getSession } from "../lib/session";

function ProfileIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      width="26"
      height="26"
      role="img"
      aria-label="Profile"
    >
      <circle cx="20" cy="14" r="7" fill="#fff" opacity="0.9" />
      <path d="M6 35c1.5-9 8-13 14-13s12.5 4 14 13" fill="#fff" opacity="0.9" />
    </svg>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [pending, setPending] = useState(0);
  const session = getSession();
  const guardId = session?.guardId;

  useEffect(() => {
    let mounted = true;
    const refresh = () =>
      listGatePasses(guardId).then(
        (queued) => mounted && setPending(queued.length),
      );
    refresh();
    const interval = setInterval(() => {
      refresh();
    }, 4000);
    return () => {
      mounted = false;
      clearInterval(interval);
    };
  }, [guardId]);

  function handleLogout() {
    clearSession();
    navigate("/login", { replace: true });
  }

  return (
    <div className="screen">
      <div className="top-band top-band-photo">
        <img
          src={dashboardImg}
          className="band-bg"
          alt="Vimpact Care Gate Pass app preview"
        />
        <div className="band-scrim" />
        <div className="greet-row band-content">
          <div className="avatar">
            <ProfileIcon />
          </div>
          <div className="greet-text">
            <div className="hello">Welcome back,</div>
            <div className="name">{session?.name}</div>
            <span className="greet-underline" />
          </div>
          <div className="greet-actions">
            <div
              className="bell"
              title={pending > 0 ? `${pending} waiting to sync` : "All synced"}
            >
              <BellIcon size={18} />
              {pending > 0 && <span className="dot" />}
            </div>
            <button
              type="button"
              className="logout-chip"
              onClick={handleLogout}
            >
              Log out
            </button>
          </div>
        </div>
      </div>
      <div className="app-body">
        <div className="stat-card card-overlap">
          <span className="label">Waiting to sync</span>
          <span className="value">{pending}</span>
          <span className="sub">
            {pending > 0 ?
              "Uploading in the background — no action needed"
            : "All caught up"}
          </span>
        </div>

        <div className="tile-row">
          <button className="tile tile-blue" onClick={() => navigate("/add")}>
            <span className="tile-icon">
              <img
                src={addGatePassTile}
                alt=""
                width={56}
                height={56}
                draggable={false}
              />
            </span>
            <span className="tile-label">Add Gate Pass</span>
          </button>
          <button
            className="tile tile-orange"
            onClick={() => navigate("/list")}
          >
            <span className="tile-icon">
              <img
                src={viewGatePassTile}
                alt=""
                width={56}
                height={56}
                draggable={false}
              />
            </span>
            <span className="tile-label">View Gate Pass</span>
          </button>
        </div>

        <div className="spacer" />
        <p className="footnote">
          {session?.gate}
          {" · "}
          <button type="button" className="linklike" onClick={handleLogout}>
            Log out
          </button>
        </p>
      </div>
    </div>
  );
}
