export function LandingHeroHeading() {
  return (
    <>
      <h1 className="landing-headline">
        <span>Grow direct bookings.</span>
        <span>Keep more revenue.</span>
        <span>No booking fees.</span>
      </h1>
      <div className="landing-metrics" aria-hidden="true">
        <MetricCard rising />
        <MetricCard rising={false} />
      </div>
    </>
  );
}

function MetricCard({ rising }: { rising: boolean }) {
  const line = rising
    ? "M2 71 C15 55 24 42 39 50 S58 56 70 39 S87 36 98 34 S115 19 128 5"
    : "M2 4 C26 40 65 66 128 66";
  const gradient = rising ? "booking-trend-fill" : "ota-trend-fill";
  return (
    <div className={`landing-metric ${rising ? "metric-bookings" : "metric-ota"}`}>
      <span className="metric-delta">{rising ? "+42%" : "↓ 0% fees"}</span>
      <svg viewBox="0 0 132 84" aria-hidden="true">
        <defs>
          <linearGradient id={gradient} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".24" />
            <stop offset="1" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="metric-fill" d={`${line} V84 H2 Z`} fill={`url(#${gradient})`} />
        <path className="metric-trend" d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" pathLength="1" />
        <circle className="metric-endpoint" cx="128" cy={rising ? 5 : 66} r="4" fill="currentColor" />
      </svg>
      <strong>{rising ? "Direct Bookings ↑" : "OTA Fees ↓"}</strong>
      <span>{rising ? "84% direct" : "Saved $4,820/mo"}</span>
    </div>
  );
}
