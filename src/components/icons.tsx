import type { ReactNode } from "react";

const icon = (paths: ReactNode) =>
  function Icon() {
    return (
      <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {paths}
      </svg>
    );
  };

export const BackIcon = icon(<path d="M12 4.5 6.5 10l5.5 5.5" />);
export const PlusIcon = icon(<path d="M10 4v12M4 10h12" />);
export const TrashIcon = icon(<path d="M4 6h12M8 6V4.2h4V6M5.6 6l.7 9.8h7.4l.7-9.8M8.6 9v4M11.4 9v4" />);
export const HistoryIcon = icon(<path d="M4.2 7.2A6.5 6.5 0 1 1 3.5 10M4 3.8v3.6h3.6M10 6.6V10l2.4 1.6" />);
export const ExportIcon = icon(<path d="M10 3.5v8.4M6.6 8.7 10 12l3.4-3.3M4 13.5v2.8h12v-2.8" />);
export const ShareIcon = icon(<path d="M8 9.6a2.9 2.9 0 1 0 0-5.8 2.9 2.9 0 0 0 0 5.8ZM2.8 16.4c.3-2.8 2.4-4.4 5.2-4.4 1.2 0 2.2.3 3 .8M15 11.5v5M12.5 14h5" />);
export const BulletsIcon = icon(<path d="M8 5.5h8.5M8 10h8.5M8 14.5h8.5M3.9 5.5h.01M3.9 10h.01M3.9 14.5h.01" strokeWidth="1.9" />);
export const NumbersIcon = icon(
  <>
    <path d="M8.5 5.5h8M8.5 10h8M8.5 14.5h8" strokeWidth="1.9" />
    <path d="M3.2 4.3 4.4 3.6v3.6M3 12.9c.3-1 2.2-.9 2.1.3-.1.8-1.2 1.2-2 2.2h2.2" strokeWidth="1.3" />
  </>,
);
export const UndoIcon = icon(<path d="M7 4.5 3.5 8 7 11.5M3.8 8h7.7a4 4 0 0 1 0 8H8" />);
export const RedoIcon = icon(<path d="M13 4.5 16.5 8 13 11.5M16.2 8H8.5a4 4 0 0 0 0 8H12" />);
export const PauseIcon = icon(<path d="M7 5v10M13 5v10" strokeWidth="2" />);
export const PlayIcon = icon(<path d="M7 4.8v10.4l8-5.2z" fill="currentColor" />);
export const EyeIcon = icon(<><path d="M2 10s2.9-5.2 8-5.2S18 10 18 10s-2.9 5.2-8 5.2S2 10 2 10Z" /><circle cx="10" cy="10" r="2.4" /></>);
export const EyeOffIcon = icon(<><path d="M2 10s2.9-5.2 8-5.2S18 10 18 10s-2.9 5.2-8 5.2S2 10 2 10Z" /><circle cx="10" cy="10" r="2.4" /><path d="M3.5 16.5l13-13" /></>);

export function GoogleIcon() {
  return (
    <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true">
      <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
      <path fill="#FBBC05" d="M3.96 10.71a5.41 5.41 0 0 1 0-3.42V4.96H.96a9 9 0 0 0 0 8.08l3-2.33Z" />
      <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.59A9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58Z" />
    </svg>
  );
}
