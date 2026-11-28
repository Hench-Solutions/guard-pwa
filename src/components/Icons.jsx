/** Stroke icon set — 1.75px, round caps; inherits currentColor. */

function Icon({ size = 18, className, children, title, decorative = true }) {
  return (
    <svg
      className={className ? `icon ${className}` : "icon"}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={decorative ? true : undefined}
      role={decorative ? undefined : "img"}
      aria-label={!decorative && title ? title : undefined}
    >
      {children}
    </svg>
  );
}

const stroke = {
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

export function BellIcon(props) {
  return (
    <Icon {...props}>
      <path d="M6 9a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" {...stroke} />
      <path d="M10 21a2 2 0 0 0 4 0" {...stroke} />
    </Icon>
  );
}

export function CameraIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M4 8.5h3.2l1.3-2h7l1.3 2H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20.5H4A1.5 1.5 0 0 1 2.5 19v-9A1.5 1.5 0 0 1 4 8.5z"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M4 8.5h3.2l1.3-2h7l1.3 2H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 20.5H4A1.5 1.5 0 0 1 2.5 19v-9A1.5 1.5 0 0 1 4 8.5z"
        {...stroke}
      />
      <circle cx="12" cy="14" r="3.25" fill="currentColor" opacity="0.22" />
      <circle cx="12" cy="14" r="3.25" {...stroke} />
      <circle cx="12" cy="14" r="1.35" fill="currentColor" />
    </Icon>
  );
}

export function FolderIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l1.8 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-11z"
        fill="currentColor"
        opacity="0.18"
      />
      <path
        d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l1.8 2H19a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-11z"
        {...stroke}
      />
    </Icon>
  );
}

export function GalleryIcon(props) {
  return (
    <Icon {...props}>
      <rect
        x="3.5"
        y="5"
        width="17"
        height="14"
        rx="2"
        fill="currentColor"
        opacity="0.14"
      />
      <rect x="3.5" y="5" width="17" height="14" rx="2" {...stroke} />
      <circle cx="9" cy="10.5" r="1.75" fill="currentColor" opacity="0.35" />
      <circle cx="9" cy="10.5" r="1.75" {...stroke} />
      <path
        d="M3.5 16.5l4.5-4 3.5 3 2.5-2 6.5 5.5"
        fill="currentColor"
        opacity="0.2"
      />
      <path d="M3.5 16.5l4.5-4 3.5 3 2.5-2 6.5 5.5" {...stroke} />
    </Icon>
  );
}

export function DocumentIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M8 3.5h6.5L19 8v12.5a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z"
        {...stroke}
      />
      <path d="M14.5 3.5V8H19" {...stroke} />
    </Icon>
  );
}

export function CloudIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M7.5 18h9.2a4 4 0 0 0 .6-7.95A5.5 5.5 0 0 0 7.2 8.4 3.8 3.8 0 0 0 7.5 18z"
        {...stroke}
      />
    </Icon>
  );
}

export function CheckIcon(props) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.14" />
      <path d="M5 12.5l4.5 4.5L19 7" {...stroke} strokeWidth={2} />
    </Icon>
  );
}

export function CloseIcon(props) {
  return (
    <Icon {...props}>
      <path d="M6 6l12 12M18 6L6 18" {...stroke} />
    </Icon>
  );
}

export function BackspaceIcon(props) {
  return (
    <Icon {...props}>
      <path
        d="M9.5 6H20a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 18H9.5L4 12.2 9.5 6z"
        {...stroke}
      />
      <path d="M12 10l5 5M17 10l-5 5" {...stroke} />
    </Icon>
  );
}

export function HomeIcon(props) {
  return (
    <Icon {...props}>
      <path d="M4 10.5L12 4l8 6.5" {...stroke} />
      <path d="M6.5 9.5V20h4.5v-5.5h2V20H18V9.5" {...stroke} />
    </Icon>
  );
}

export function ArrowLeftIcon(props) {
  return (
    <Icon {...props}>
      <path d="M19 12H5M11 6l-6 6 6 6" {...stroke} />
    </Icon>
  );
}

export function PlusIcon(props) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" {...stroke} />
    </Icon>
  );
}
