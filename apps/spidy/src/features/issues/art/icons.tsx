/* small inked pictures, drawn on a 48 by 48 sheet. .f takes the colour of the panel, .w is white */
const ART = {
  badge: (
    <>
      <path d="M19 4h10v10H19z" />
      <rect className="w" x="8" y="10" width="32" height="34" rx="4" />
      <circle className="f" cx="24" cy="23" r="6" />
      <path className="f" d="M14 39c1-11 19-11 20 0z" />
    </>
  ),
  envelope: (
    <>
      <path className="w" d="M12 6h24v20H12z" />
      <path d="M17 12h14M17 17h9" />
      <path className="f" d="M5 18l19 13 19-13v24H5z" />
    </>
  ),
  leave: (
    <>
      <circle className="f" cx="36" cy="12" r="7" />
      <path d="M17 42c2-10 2-18-1-24" />
      <path
        className="w"
        d="M16 18C9 9 4 14 3 20c5-4 9-3 13-2 0-9 8-12 13-9-5 1-9 4-13 9 6-2 11 1 12 6-4-3-8-4-12-4z"
      />
      <path className="f" d="M4 43c10-7 28-7 40 0z" />
    </>
  ),
  calendar: (
    <>
      <rect className="w" x="6" y="10" width="36" height="32" rx="3" />
      <path className="f" d="M6 10h36v10H6z" />
      <path d="M15 5v10M33 5v10M14 28h4M23 28h4M14 35h4" />
      <circle cx="32" cy="32" r="6" />
    </>
  ),
  wallet: (
    <>
      <path className="w" d="M10 8l26 2v10H10z" />
      <rect className="f" x="5" y="14" width="38" height="28" rx="4" />
      <path className="w" d="M28 23h17v11H28z" />
      <circle cx="34" cy="28.500" r="2.500" />
    </>
  ),
  ticket: (
    <>
      <path className="f" d="M4 12h40v8a5 5 0 000 10v8H4v-8a5 5 0 000-10z" />
      <path d="M18 31l12-12" />
      <circle cx="18" cy="21" r="2" />
      <circle cx="30" cy="29" r="2" />
    </>
  ),
  globe: (
    <>
      <circle className="f" cx="24" cy="24" r="19" />
      <path d="M5 24h38M24 5c-13 12-13 26 0 38M24 5c13 12 13 26 0 38" />
    </>
  ),
  invoice: (
    <>
      <path className="w" d="M11 4h26v40l-4-3-5 3-4-3-4 3-5-3-4 3z" />
      <path d="M17 13h14M17 20h14M17 27h8" />
      <path className="f" d="M27 30h7v6h-7z" />
    </>
  ),
  folder: (
    <>
      <path className="f" d="M4 10h15l5 6h20v26H4z" />
      <path className="w" d="M4 21h40v21H4z" />
    </>
  ),
  tasks: (
    <>
      <rect className="w" x="8" y="6" width="32" height="38" rx="3" />
      <path className="f" d="M17 3h14v8H17z" />
      <path d="M13 21l3 3 6-6M13 33l3 3 6-6M27 22h8M27 34h8" />
    </>
  ),
  team: (
    <>
      <circle className="f" cx="14" cy="17" r="7" />
      <circle className="f" cx="34" cy="17" r="7" />
      <path className="w" d="M2 40c0-17 24-17 24 0zM22 40c0-17 24-17 24 0z" />
    </>
  ),
  chat: (
    <>
      <path className="w" d="M4 7h30v22H17l-9 8v-8H4z" />
      <path className="f" d="M20 19h24v18h-3v7l-8-7H20z" />
    </>
  ),
  bell: (
    <>
      <path className="f" d="M24 6c-9 0-12 8-12 14 0 9-4 11-5 15h34c-1-4-5-6-5-15 0-6-3-14-12-14z" />
      <path className="w" d="M19 35a5 6 0 0010 0z" />
      <path d="M4 16l4-6M44 16l-4-6" />
    </>
  ),
  sheet: (
    <>
      <rect className="w" x="5" y="7" width="38" height="34" />
      <path d="M5 17h38M5 29h38M18 7v34M31 7v34" />
      <path className="f" d="M18 17h13v12H18z" />
    </>
  ),
  log: (
    <>
      <path className="w" d="M10 5h28v38H10z" />
      <circle className="f" cx="17" cy="14" r="3" />
      <circle className="f" cx="17" cy="24" r="3" />
      <circle className="f" cx="17" cy="34" r="3" />
      <path d="M24 14h9M24 24h9M24 34h6" />
    </>
  ),
  mountain: (
    <>
      <circle className="f" cx="36" cy="12" r="6" />
      <path className="w" d="M3 41l16-27 10 16 5-7 11 18z" />
    </>
  ),
  card: (
    <>
      <rect className="f" x="4" y="11" width="40" height="28" rx="4" />
      <path className="w" d="M10 18h10v8H10z" />
      <path d="M10 32h20" />
    </>
  ),
  hotel: (
    <>
      <path className="w" d="M9 7h30v36H9z" />
      <path className="f" d="M15 13h6v6h-6zM27 13h6v6h-6zM15 24h6v6h-6zM27 24h6v6h-6z" />
      <path d="M20 43v-8h8v8M3 43h42" />
    </>
  ),
  compass: (
    <>
      <circle className="w" cx="24" cy="24" r="19" />
      <path className="f" d="M33 15l-5 13-13 5 5-13z" />
      <circle cx="24" cy="24" r="2" />
    </>
  ),
  bank: (
    <>
      <path className="f" d="M4 17L24 5l20 12z" />
      <path d="M10 21v16M19 21v16M29 21v16M38 21v16" />
      <path className="w" d="M4 37h40v6H4z" />
    </>
  ),
  cash: (
    <>
      <rect className="f" x="4" y="13" width="40" height="23" />
      <circle className="w" cx="24" cy="24.500" r="7" />
      <path d="M10 19v11M38 19v11" />
    </>
  ),
  savings: (
    <>
      <path className="f" d="M10 17c6-9 26-9 31 3h4v11h-5l-3 5v7h-7v-4H20v4h-7v-8c-6-4-8-12-3-18z" />
      <path d="M20 17h10M36 24h.5M6 22c-4-1-4-6 0-6" />
    </>
  ),
  chart: (
    <>
      <path d="M5 5v38h38" />
      <path className="f" d="M11 29h7v14h-7zM22 20h7v23h-7zM33 10h7v33h-7z" />
    </>
  ),
  cup: (
    <>
      <path className="f" d="M10 18h24l-3 25H13z" />
      <path d="M34 23c10 0 9 13-2 12M17 12c-4-4 3-5 0-9M27 12c-4-4 3-5 0-9" />
    </>
  ),
  auto: (
    <>
      <path className="f" d="M7 34V15c6-9 22-9 27-2l9 14v7z" />
      <path className="w" d="M13 16h16l6 10H13z" />
      <circle className="w" cx="14" cy="36" r="6" />
      <circle className="w" cx="36" cy="36" r="6" />
    </>
  ),
  plate: (
    <>
      <circle className="w" cx="24" cy="24" r="18" />
      <circle className="f" cx="24" cy="24" r="10" />
      <path d="M5 6v10c0 4 6 4 6 0V6M8 6v36M42 6c-6 4-6 16 0 18v18" />
    </>
  ),
  lock: (
    <>
      <path d="M15 22v-7a9 9 0 0118 0v7" />
      <rect className="f" x="9" y="21" width="30" height="23" rx="3" />
      <path d="M24 29v8" />
    </>
  ),
  key: (
    <>
      <circle className="f" cx="14" cy="24" r="10" />
      <circle className="w" cx="12" cy="24" r="3" />
      <path d="M24 24h21M37 24v9M44 24v7" />
    </>
  ),
  mail: (
    <>
      <path className="w" d="M4 11h40v27H4z" />
      <path d="M4 11l20 16 20-16" />
      <circle className="f" cx="38" cy="36" r="8" />
    </>
  ),
  tag: (
    <>
      <path className="f" d="M4 5h20l20 20-19 19L5 24z" />
      <circle className="w" cx="14" cy="15" r="4" />
      <path d="M21 27l9-9M27 33l7-7" />
    </>
  ),
  server: (
    <>
      <path className="f" d="M7 6h34v11H7zM7 19h34v11H7zM7 32h34v11H7z" />
      <path d="M13 11.500h.5M13 24.500h.5M13 37.500h.5M24 11.500h11M24 24.500h11M24 37.500h11" />
    </>
  ),
  code: (
    <>
      <rect className="w" x="4" y="8" width="40" height="32" rx="3" />
      <path className="f" d="M4 8h40v8H4z" />
      <path d="M16 23l-6 5 6 5M32 23l6 5-6 5M27 21l-6 14" />
    </>
  ),
  map: (
    <>
      <path className="w" d="M4 10l13-5 14 5 13-5v33l-13 5-14-5-13 5z" />
      <path d="M17 5v33M31 10v33" />
      <circle className="f" cx="24" cy="23" r="5" />
    </>
  ),
  tick: (
    <>
      <circle className="f" cx="24" cy="24" r="20" />
      <path d="M13 25l8 8 15-17" />
    </>
  ),
};
export type IconName = keyof typeof ART;

export const Icon = ({name, className = ''}: {name: IconName; className?: string}) => (
  <svg className={`ico ${className}`} viewBox="0 0 48 48" aria-hidden="true">
    {ART[name]}
  </svg>
);
