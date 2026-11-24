import type { Palette, SceneId } from "@/lib/templates";

/**
 * Hand-drawn line illustrations shown until the hotel adds its own photo.
 * Thin ink strokes on paper, warm light only in the windows: drawn, not rendered.
 */
export function Scene({ id, p }: { id: SceneId; p: Palette; uid?: string }) {
  const ink = p.accent;
  const s = { fill: "none", stroke: ink, strokeWidth: 1.5, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const thin = { ...s, strokeWidth: 1.1, opacity: 0.75 };
  const lit = { fill: p.glow, stroke: ink, strokeWidth: 1.2 };
  const ticks = (y0: number, xs: number[], h = 9) => xs.map((x) => <path key={x} d={`M${x} ${y0} v${h}`} {...thin} />);
  const birds = (x: number, y: number) => <path d={`M${x} ${y} q5 6 10 0 M${x + 22} ${y - 10} q4 5 8 0`} {...thin} />;
  return (
    <svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style={{ display: "block" }}>
      <rect width="600" height="400" fill={p.soft} />
      {id === "vineyard" && (
        <g>
          {birds(210, 150)}
          <circle cx="420" cy="150" r="24" {...s} />
          <path d="M-10 278 Q150 250 300 258 T610 262" {...s} />
          <path d="M-10 300 Q180 282 330 286 T610 284" {...s} />
          <path d="M10 326 Q200 318 360 320 T610 316" {...thin} />
          {ticks(266, [60, 90, 120, 150, 180, 360, 390, 420, 450, 480, 510])}
          <path d="M262 258 V212 M262 212 L300 184 L338 212 M338 212 V258" {...s} />
          <path d="M255 216 L300 180 L345 216" {...s} />
          <path d="M322 196 V176 H330 V203" {...s} />
          <rect x="272" y="222" width="12" height="12" {...lit} /><rect x="294" y="222" width="12" height="12" {...lit} /><rect x="316" y="222" width="12" height="12" {...lit} />
          <path d="M292 258 V244 a8 8 0 0 1 16 0 V258" {...s} />
          <ellipse cx="236" cy="226" rx="8" ry="30" {...s} /><path d="M236 256 v6" {...s} />
          <ellipse cx="372" cy="234" rx="6" ry="24" {...s} /><path d="M372 258 v4" {...s} />
          <path d="M200 254 c-12 0 -14 -14 -4 -18 c-2 -10 10 -16 16 -8 c8 -6 18 2 14 10 c8 4 4 16 -6 16 Z M210 254 v6" {...s} />
        </g>
      )}
      {id === "coast" && (
        <g>
          {birds(180, 140)}
          <path d="M-10 262 H610" {...s} />
          <path d="M248 262 a34 34 0 0 1 68 0" {...s} />
          {[[60, 284], [150, 300], [250, 286], [90, 320], [330, 312], [200, 336]].map(([x, y]) => <path key={`${x}${y}`} d={`M${x} ${y} q8 -6 16 0 t16 0 t16 0`} {...thin} />)}
          <path d="M610 262 H500 Q470 262 458 238 Q444 214 420 212 L400 212" {...s} />
          <path d="M400 212 Q392 236 402 262" {...thin} />
          <path d="M438 212 L444 132 H460 L466 212" {...s} />
          <path d="M441 180 H463 M443 156 H461" {...s} />
          <rect x="444" y="114" width="16" height="18" {...lit} />
          <path d="M440 114 L452 100 L464 114" {...s} />
          <path d="M432 108 l-10 -4 M472 108 l10 -4" {...thin} />
          <path d="M150 256 H200 L192 266 H158 Z" {...s} />
          <path d="M176 254 V198 L202 252 Z M172 254 V210 L152 252 Z" {...s} />
        </g>
      )}
      {id === "mountain" && (
        <g>
          <path d="M400 128 a20 20 0 1 0 14 34 a16 16 0 1 1 -14 -34 Z" {...s} />
          <path d="M-10 270 L110 168 L170 220 L250 130 L330 214 L390 166 L470 236 L610 250" {...s} />
          <path d="M226 158 L240 170 L252 156 L262 170 L274 158" {...thin} />
          <path d="M92 184 L104 192 L114 180 L124 190" {...thin} />
          <path d="M-10 296 Q150 270 300 282 T610 284" {...s} />
          <path d="M10 326 Q200 314 360 318 T610 314" {...thin} />
          {[[80, 292, 1], [118, 290, 0.75], [460, 290, 1], [500, 292, 0.8], [536, 290, 0.65]].map(([x, y, k], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${k})`}><path d="M0 -62 L-14 -34 H-6 L-20 -8 H20 L6 -34 H14 Z M0 -8 V2" {...s} /></g>
          ))}
          <path d="M262 284 L300 222 L338 284" {...s} />
          <path d="M254 286 L300 212 L346 286" {...s} />
          <path d="M292 284 V262 H308 V284" {...s} />
          <rect x="293" y="240" width="14" height="12" {...lit} />
          <path d="M322 236 V214 H330 V248" {...s} />
          <path d="M326 208 q-8 -10 2 -18 q10 -8 0 -18" {...thin} />
        </g>
      )}
      {id === "city" && (
        <g>
          <path d="M-10 318 H610" {...s} />
          <path d="M-10 330 H610" {...thin} />
          <path d="M186 318 V112 H414 V318" {...s} />
          <path d="M176 112 H424 M180 104 H420 V112" {...s} />
          <path d="M186 210 H414" {...thin} />
          {[0, 1, 2, 3].map((c) => [0, 1].map((r) => {
            const x = 206 + c * 52, y = 132 + r * 96;
            if (r === 1 && (c === 1 || c === 2)) return null;
            return <g key={`${c}${r}`}><path d={`M${x} ${y + 52} V${y + 14} a12 12 0 0 1 24 0 V${y + 52} Z`} {...((c + r) % 2 ? s : lit)} /><path d={`M${x + 12} ${y + 4} V${y + 52} M${x} ${y + 30} H${x + 24}`} {...thin} /><path d={`M${x - 4} ${y + 56} H${x + 28}`} {...s} /></g>;
          }))}
          <path d="M276 318 V262 a24 24 0 0 1 48 0 V318" {...s} />
          <path d="M300 238 V318" {...thin} />
          <circle cx="292" cy="290" r="2" fill={ink} /><circle cx="308" cy="290" r="2" fill={ink} />
          <path d="M262 236 H338 M262 236 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 12 0 q6 10 14 0" {...s} />
          {[220, 380].map((x) => <path key={x} d={`M${x - 16} 318 v-14 h32 v14 M${x - 18} 304 c-6 -14 8 -20 12 -12 c2 -10 16 -10 16 0 c6 -8 18 0 10 12`} {...s} />)}
          {[130, 470].map((x) => <g key={x}><path d={`M${x} 318 V226 M${x - 6} 318 h12`} {...s} /><rect x={x - 9} y="208" width="18" height="18" rx="2" {...lit} /><path d={`M${x - 11} 208 l11 -8 l11 8`} {...s} /></g>)}
        </g>
      )}
      {id === "desert" && (
        <g>
          <circle cx="300" cy="150" r="30" {...s} />
          {[0, 45, 90, 135, 180].map((a) => { const r = (a * Math.PI) / 180; return <path key={a} d={`M${300 - Math.cos(r) * 40} ${150 - Math.sin(r) * 40} L${300 - Math.cos(r) * 52} ${150 - Math.sin(r) * 52}`} {...thin} />; })}
          <path d="M-10 252 H60 L76 214 H170 L186 252 H400 L414 226 H500 L512 252 H610" {...s} />
          <path d="M-10 288 Q170 270 330 280 T610 276" {...s} />
          <path d="M10 318 Q220 308 380 312 T610 308" {...thin} />
          <path d="M318 280 V232 q0 -6 6 -6 H384 V214 q0 -6 6 -6 H420 q6 0 6 6 V280" {...s} />
          {[332, 350, 368, 398, 414].map((x) => <circle key={x} cx={x} cy={x > 390 ? 218 : 236} r="2" fill={ink} />)}
          <path d="M340 280 V260 a9 9 0 0 1 18 0 V280" {...s} />
          <rect x="390" y="248" width="14" height="14" rx="2" {...lit} />
          {[[170, 286, 1], [480, 282, 0.7]].map(([x, y, k], i) => (
            <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
              <path d="M-8 0 V-86 a8 8 0 0 1 16 0 V0" {...s} />
              <path d="M-8 -36 H-22 a6 6 0 0 1 -6 -6 V-62 a6 6 0 0 1 12 0 V-48 H-8" {...s} />
              <path d="M8 -46 H22 a6 6 0 0 0 6 -6 V-70 a6 6 0 0 0 -12 0 V-58 H8" {...s} />
            </g>
          ))}
          {birds(420, 128)}
        </g>
      )}
      {id === "lake" && (
        <g>
          <path d="M424 120 a18 18 0 1 0 12 30 a14 14 0 1 1 -12 -30 Z" {...s} />
          <path d="M-10 254 L20 230 L34 246 L56 218 L74 244 L96 226 L118 250 L170 246 L240 250 L340 248 L420 252 L460 226 L478 246 L500 216 L522 244 L548 222 L566 248 L610 246" {...s} />
          <path d="M-10 262 H610" {...s} />
          {[[300, 282, 90], [120, 296, 60], [380, 304, 70], [210, 322, 80], [460, 290, 40]].map(([x, y, w]) => <path key={`${x}${y}`} d={`M${x} ${y} h${w}`} {...thin} />)}
          <path d="M424 276 h14 M420 288 h22 M426 300 h10" stroke={p.glow} strokeWidth="2" strokeLinecap="round" />
          <path d="M126 262 V222 L170 194 L214 222 V262" {...s} />
          <path d="M118 226 L170 188 L222 226" {...s} />
          <rect x="138" y="230" width="14" height="13" {...lit} /><rect x="188" y="230" width="14" height="13" {...lit} />
          <path d="M162 262 V240 H178 V262" {...s} />
          <path d="M194 204 V184 H202 V210" {...s} />
          <path d="M214 262 L214 262 M222 270 H300 M232 270 V286 M262 270 V286 M292 270 V286" {...s} />
          <path d="M318 296 q32 12 64 0 q-32 -4 -64 0 Z" {...s} />
          <path d="M340 290 l18 12" {...thin} />
        </g>
      )}
    </svg>
  );
}

export type VignetteId = "room" | "table" | "morning";

/** Small line drawings for the extra photo tiles: a room, a set table, a morning coffee. */
export function Vignette({ id, p }: { id: VignetteId; p: Palette }) {
  const ink = p.accent;
  const s = { fill: "none", stroke: ink, strokeWidth: 2.4, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const thin = { ...s, strokeWidth: 1.6, opacity: 0.75 };
  const lit = { fill: p.glow, stroke: ink, strokeWidth: 2 };
  return (
    <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" style={{ display: "block" }}>
      <rect width="400" height="400" fill={p.soft} />
      {id === "room" && (
        <g>
          <path d="M126 92 h148 v96 h-148 Z M200 92 v96 M126 140 h148" {...s} />
          <path d="M140 104 q30 30 52 76 M260 104 q-30 30 -52 76" {...thin} />
          <path d="M92 300 V244 q0 -12 12 -12 H296 q12 0 12 12 V300" {...s} />
          <path d="M84 300 H316 M96 300 v20 M304 300 v20" {...s} />
          <rect x="114" y="216" width="70" height="28" rx="12" {...s} /><rect x="216" y="216" width="70" height="28" rx="12" {...s} />
          <path d="M92 262 H308" {...thin} />
          <path d="M330 300 V250 M316 250 h28 l-6 -26 h-16 Z" {...s} /><path d="M322 230 h16" stroke={p.glow} strokeWidth="6" strokeLinecap="round" />
        </g>
      )}
      {id === "table" && (
        <g>
          <path d="M60 268 H340" {...s} /><path d="M80 268 v60 M320 268 v60" {...s} />
          <ellipse cx="200" cy="244" rx="56" ry="14" {...s} /><ellipse cx="200" cy="242" rx="34" ry="8" {...thin} />
          <path d="M128 222 v40 M120 222 v14 a8 8 0 0 0 16 0 v-14" {...s} />
          <path d="M268 220 v42 M262 220 q12 6 0 20" {...s} />
          <path d="M150 168 q-14 0 -14 22 q0 18 14 18 q14 0 14 -18 q0 -22 -14 -22 Z M150 208 v50 M138 258 h24" {...s} />
          <path d="M250 168 q-14 0 -14 22 q0 18 14 18 q14 0 14 -18 q0 -22 -14 -22 Z M250 208 v50 M238 258 h24" {...s} />
          <path d="M141 192 h18 M241 192 h18" stroke={p.glow} strokeWidth="5" strokeLinecap="round" />
          <path d="M200 150 v80 M190 230 h20" {...s} /><path d="M200 136 q-8 -12 0 -22 q8 10 0 22 Z" {...lit} />
        </g>
      )}
      {id === "morning" && (
        <g>
          <path d="M70 290 H330" {...s} />
          <path d="M148 290 q-36 -4 -36 -12 h176 q0 8 -36 12" {...thin} />
          <path d="M150 276 V196 h100 v58 q0 22 -22 22 h-56 q-22 0 -22 -22" {...s} />
          <path d="M250 214 h14 q18 0 18 18 q0 18 -18 18 h-14" {...s} />
          <path d="M162 210 h76" fill="none" stroke={p.glow} strokeWidth="8" strokeLinecap="round" />
          <path d="M178 176 q-12 -16 0 -30 q12 -14 0 -30 M200 172 q-12 -16 0 -30 q12 -14 0 -30 M222 176 q-12 -16 0 -30 q12 -14 0 -30" {...thin} />
          <circle cx="318" cy="112" r="22" {...s} />
          {[0, 60, 120, 180, 240, 300].map((a) => { const r = (a * Math.PI) / 180; return <path key={a} d={`M${318 + Math.cos(r) * 30} ${112 + Math.sin(r) * 30} L${318 + Math.cos(r) * 40} ${112 + Math.sin(r) * 40}`} {...thin} />; })}
        </g>
      )}
    </svg>
  );
}
