export function EmailActionIntro({ icon, title, children }: {
  icon: "mail" | "lock" | "check";
  title: string;
  children?: React.ReactNode;
}) {
  const paths = {
    mail: "M4 6h16v12H4z M4 7l8 6 8-6",
    lock: "M6 11h12v9H6z M8 11V8a4 4 0 018 0v3",
    check: "M5 12l4 4L19 6",
  };
  return (
    <div className="auth-action-intro">
      <span className="auth-action-mark" aria-hidden>
        <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d={paths[icon]} /></svg>
      </span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  );
}
