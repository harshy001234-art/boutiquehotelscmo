/** Hand-drawn style line illustration of a small hotel among vines. Draws itself in on load. */
export function WillowArt({ color = "#5b1a2b", height = 200, style }: { color?: string; height?: number; style?: React.CSSProperties }) {
  return (
    <svg viewBox="0 0 600 240" style={{ display: "block", width: "100%", height, color, ...style }} aria-hidden="true">
      <g className="ink" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
        <circle pathLength={1} cx="470" cy="70" r="26" />
        <path pathLength={1} d="M120 52 l8 6 l8 -6 M150 40 l6 5 l6 -5" />
        <path pathLength={1} d="M0 170 C90 140 180 150 260 146 C340 142 420 128 600 150" />
        <path pathLength={1} d="M0 196 C120 170 250 182 360 176 C450 171 530 172 600 180" />
        <path pathLength={1} d="M20 214 C150 200 330 212 600 204" />
        <path pathLength={1} d="M40 186 v-10 M70 180 v-10 M100 175 v-10 M130 172 v-10 M160 170 v-10 M190 168 v-10 M220 167 v-10 M380 172 v-10 M410 170 v-10 M440 169 v-10 M470 169 v-10 M500 170 v-10 M530 172 v-10" />
        <path pathLength={1} d="M262 146 V96 L316 62 L370 96 V146 Z" />
        <path pathLength={1} d="M254 100 L316 58 L378 100" />
        <path pathLength={1} d="M346 76 V56 h10 V83" />
        <path pathLength={1} d="M280 108 h16 v16 h-16 Z M308 108 h16 v16 h-16 Z M336 108 h16 v16 h-16 Z M306 146 v-14 a10 10 0 0 1 20 0 v14" />
        <path pathLength={1} d="M226 146 C214 120 216 84 226 60 C236 84 238 120 226 146 Z M226 146 v6" />
        <path pathLength={1} d="M404 144 C394 122 396 96 404 78 C412 96 414 122 404 144 Z" />
        <path pathLength={1} d="M200 146 c-14 -2 -22 -12 -18 -22 c-8 -8 0 -20 10 -18 c4 -10 18 -10 22 0 c10 -2 16 10 10 18 c4 10 -6 20 -18 22 Z M200 146 v-14" />
      </g>
      <g fill="#e8b96a" opacity="0.85">
        <rect x="281" y="109" width="14" height="14" />
        <rect x="309" y="109" width="14" height="14" />
        <rect x="337" y="109" width="14" height="14" />
      </g>
    </svg>
  );
}
