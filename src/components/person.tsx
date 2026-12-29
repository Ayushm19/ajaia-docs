/** Everyone writes in their own pen: the same name always gets the same colour. White text passes AA on all of them. */
const PENS = ["#1740c7", "#b3401a", "#0d7355", "#8a2a7c", "#0b6b85", "#8a5a00"];

export function penOf(name: string) {
  let hash = 0;
  for (const char of name) hash = (hash * 17 + char.charCodeAt(0)) >>> 0;
  return PENS[hash % PENS.length];
}

export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return (
    <span className="avatar" style={{ background: penOf(name), width: size, height: size, fontSize: size * 0.4 }} aria-hidden="true">
      {initials}
    </span>
  );
}

export function Brand() {
  return (
    <span className="brand">
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M5 2.5h9.5L20 8v13.5H5z" fill="#fff" stroke="#14172b" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M2.5 14.8h14" stroke="#ffe14d" strokeWidth="5" />
        <path d="M8 10h6M8 14.8h8" stroke="#14172b" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
      Ajaia Docs
    </span>
  );
}
