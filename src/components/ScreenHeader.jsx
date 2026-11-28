import { useNavigate } from "react-router-dom";

import { ArrowLeftIcon, HomeIcon } from "./Icons";

export default function ScreenHeader({
  title,
  showBack = true,
  showHome = true,
  light = false,
}) {
  const navigate = useNavigate();
  const btnClass = `nav-btn${light ? " nav-btn-light" : ""}`;
  return (
    <div className={`app-header nav-header${light ? " nav-header-light" : ""}`}>
      {showBack ?
        <button
          className={btnClass}
          onClick={() => navigate(-1)}
          aria-label="Back"
        >
          <ArrowLeftIcon size={18} />
        </button>
      : <span className={`${btnClass} placeholder`} />}
      <span className="nav-title">{title}</span>
      {showHome ?
        <button
          className={btnClass}
          onClick={() => navigate("/dashboard")}
          aria-label="Home"
        >
          <HomeIcon size={18} />
        </button>
      : <span className={`${btnClass} placeholder`} />}
    </div>
  );
}
