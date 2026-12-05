import Link from "next/link";
import { Logo } from "@/components/Logo";
import styles from "./not-found.module.css";

export default function NotFound() {
  return (
    <main className={styles.page} aria-labelledby="missing-title">
      <div className={styles.brand}><Logo /></div>
      <section className={styles.panel}>
        <div className={styles.copy}>
          <span className={styles.code}>404</span>
          <h1 id="missing-title">This page couldn’t be found</h1>
          <p>The link may be out of date. You can return home or pick up your search below.</p>
          <div className={styles.actions}>
            <Link href="/" className="btn">Back to homepage</Link>
            <Link href="/stays" className="btn btn-o">Browse hotels</Link>
          </div>
          <Link href="/stays/events" className={styles.events}>Find upcoming events <span aria-hidden="true">→</span></Link>
        </div>
      </section>
      <p className={styles.help}>Something missing? <Link href="/contact">Contact us</Link></p>
    </main>
  );
}
