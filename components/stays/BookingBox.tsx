type Props = {
  slug: string; hotel: string; priceFrom?: number | null; bookable: boolean; website?: string;
  /** Nights to open the booking page on, e.g. the night of an event. */
  checkIn?: string; checkOut?: string;
  from?: string; event?: string;
};

/** One clear action: Book now opens the hotel's own booking page. Nothing to fill in first. */
export function BookingBox({ slug, hotel, priceFrom, bookable, website, checkIn, checkOut, from = "page", event }: Props) {
  const q = `from=${from}${event ? `&e=${event}` : ""}${checkIn && checkOut ? `&in=${checkIn}&out=${checkOut}` : ""}`;
  const site = website ? website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") : "";
  return (
    <div className="bk" id="book">
      <div className="bk-price">
        {priceFrom ? <><span>Rooms from</span><b>${Math.round(priceFrom).toLocaleString("en-US")}</b><span>a night</span></> : <b className="sm">Stay at {hotel}</b>}
      </div>
      {bookable
        ? <a className="bk-go" href={`/go/${slug}?${q}`} target="_blank" rel="noopener nofollow">Book now <span aria-hidden>→</span></a>
        : <a className="bk-go" href="#enquire">Ask about your dates <span aria-hidden>→</span></a>}
      <p className="bk-note">{bookable ? "Opens the hotel's own booking page, where you pick dates and see live rates." : "The hotel replies to you by email."}</p>
      <ul className="bk-why">
        <li>Book with {hotel} itself, not a middleman</li>
        <li>No fees added by us</li>
        <li>Questions go straight to the hotel team</li>
      </ul>
      <div className="bk-links">
        {site && <a href={`/go/${slug}?from=website&to=site`} target="_blank" rel="noopener nofollow">{site} ↗</a>}
        <a href="#enquire">Ask a question</a>
      </div>
    </div>
  );
}
