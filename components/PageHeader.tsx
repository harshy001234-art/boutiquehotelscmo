/** The same top of every studio page: kicker, serif title, one line of status, and the page's actions (one primary). */
export function PageHeader({ kicker, title, status, actions, children }: { kicker?: string; title: React.ReactNode; status?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="ph">
      <div className="ph-text">
        {kicker && <span className="label">{kicker}</span>}
        <h1 className="ph-title">{title}</h1>
        {status && <div className="ph-status">{status}</div>}
        {children}
      </div>
      {actions && <div className="ph-actions">{actions}</div>}
    </header>
  );
}
