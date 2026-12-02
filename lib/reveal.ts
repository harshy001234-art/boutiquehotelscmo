/** One reveal per element. Measure the batch before writing classes, and never hide content already in view. */
export function observeReveals(elements: HTMLElement[], directional = false) {
  if (typeof IntersectionObserver === "undefined") return () => {};
  const classes = ["rv-wait", "rv-up", "rv-l", "rv-r"];
  const active = new Map<HTMLElement, string>();
  const plans = elements.filter((el) => el.dataset.rvDone !== "1").map((el) => {
    const rect = el.getBoundingClientRect();
    const parent = directional ? el.parentElement?.getBoundingClientRect() : null;
    const full = !parent || rect.width > parent.width * 0.7;
    const left = !parent || rect.left - parent.left < parent.width / 3;
    return { el, rect, cls: full ? "rv-up" : left ? "rv-l" : "rv-r", delay: full || left ? 0 : 80 };
  });
  const finish = (event: Event) => {
    const el = event.currentTarget as HTMLElement;
    if (event.type !== "focusin" && event.target !== el) return;
    el.dataset.rvDone = "1";
    clear(el);
  };
  const clear = (el: HTMLElement) => {
    observer.unobserve(el);
    el.classList.remove(...classes);
    el.style.removeProperty("--rv-d");
    el.removeEventListener("animationend", finish);
    el.removeEventListener("animationcancel", finish);
    el.removeEventListener("focusin", finish);
    active.delete(el);
  };
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const el = entry.target as HTMLElement;
      observer.unobserve(el);
      const cls = active.get(el);
      if (!cls) continue;
      el.dataset.rvDone = "1";
      el.classList.remove("rv-wait");
      el.classList.add(cls);
      el.addEventListener("animationend", finish);
      el.addEventListener("animationcancel", finish);
    }
  }, { rootMargin: "80px 0px", threshold: 0 });
  for (const { el, rect, cls, delay } of plans) {
    // Large sections stay readable; fading their entire surface costs a large compositing layer.
    if (rect.top < window.innerHeight || rect.height > window.innerHeight * 1.1) continue;
    active.set(el, cls);
    el.style.setProperty("--rv-d", `${delay}ms`);
    el.classList.add("rv-wait");
    el.addEventListener("focusin", finish);
    observer.observe(el);
  }
  return () => { observer.disconnect(); for (const el of [...active.keys()]) clear(el); };
}
