export function LogoArt({ size, dark = false }: { size: number; dark?: boolean }) {
  const line = dark ? "#cdface" : "#003d3d";
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      <path d="M24 1c.6 2.3 1.7 3.4 4 4-2.3.6-3.4 1.7-4 4-.6-2.3-1.7-3.4-4-4 2.3-.6 3.4-1.7 4-4Z" fill={dark ? "#45d9a1" : "#178063"} />
      <path d="M8 44V28a16 16 0 0 1 32 0v16M4 45h40" stroke={line} strokeWidth="2.3" />
      <path d="M14 44V29a10 10 0 0 1 20 0v15" stroke={line} strokeWidth="1.5" />
      <path d="M18 45V33a6 6 0 0 1 12 0v12H18Zm6-15-3.5 5h2l-1 9h5l-1-9h2L24 30Z" fill={line} fillRule="evenodd" />
    </svg>
  );
}
