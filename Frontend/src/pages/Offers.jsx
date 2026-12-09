import { Link } from "react-router-dom";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Gift,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import PhotoCredits from "../components/PhotoCredits";
import rentalHeroVideo from "../assets/346526_medium.mp4";

const offers = [
  {
    code: "RIDE5",
    title: "A little off your first ride",
    detail: "A sample 5% discount on your first demo booking.",
    type: "FIRST RIDE",
    amount: "5%",
    color: "mint",
  },
  {
    code: "WEEKLY10",
    title: "Stay a little longer",
    detail: "A sample 10% reduction on a four-week demo estimate.",
    type: "LONGER RENTAL",
    amount: "10%",
    color: "sun",
  },
  {
    code: "EVHUB",
    title: "Electric rider perk",
    detail: "A sample promo code for the EV Rental Hub demo experience.",
    type: "DEMO PERK",
    amount: "PERK",
    color: "blue",
  },
];

export default function Offers() {
  const [copied, setCopied] = useState("");
  const [copyError, setCopyError] = useState("");
  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      setCopyError("");
      window.setTimeout(
        () => setCopied((current) => (current === code ? "" : current)),
        2200,
      );
    } catch (error) {
      console.error("Unable to copy offer code:", error);
      setCopied("");
      setCopyError(
        "Clipboard access is unavailable. Select and copy the code manually.",
      );
    }
  };

  return (
    <div className="rental-home inner-page">
      <nav className="nav rental-nav">
        <Link className="home-brand" to="/">
          <span className="brand-mark">
            <Zap size={19} fill="currentColor" />
          </span>
          <span>EV RENTAL HUB</span>
        </Link>
        <div className="rental-nav-links">
          <Link to="/">Home</Link>
          <Link to="/tariff">Tariff</Link>
          <Link to="/offers" aria-current="page">
            Offers
          </Link>
        </div>
        <Link className="btn primary nav-login" to="/profile">
          My profile <ArrowRight size={15} />
        </Link>
      </nav>

      <header className="inner-hero offers-hero">
        <div className="offers-hero-video" aria-hidden="true">
          <video src={rentalHeroVideo} autoPlay loop muted playsInline />
        </div>
        <div className="offers-hero-copy">
          <span className="section-kicker">
            <Gift size={15} /> A LITTLE EXTRA FOR YOUR RIDE
          </span>
          <h1>
            Good rides.
            <br />
            <span>Good surprises.</span>
          </h1>
          <p>
            Browse sample promo codes for the EV Rental Hub demo. Copy a code to
            try the interaction—these aren't live discounts.
          </p>
          <div className="offers-disclaimer">
            <ShieldCheck size={16} /> Demo promotions only · No cash value · No
            real checkout redemption
          </div>
        </div>
      </header>

      <main className="offers-main">
        <div className="inner-section-heading">
          <div>
            <span className="section-kicker">SAMPLE PROMOTIONS</span>
            <h2>Offers for your next ride</h2>
            <p>Each card below is an example of a possible rental promotion.</p>
          </div>
          <Sparkles className="offers-spark" size={30} />
        </div>
        {copyError && (
          <p className="offer-copy-error" role="status">
            {copyError}
          </p>
        )}
        <div className="offers-grid">
          {offers.map((offer) => (
            <article
              className={`offer-card offer-${offer.color}`}
              key={offer.code}
            >
              <div className="offer-top">
                <span className="offer-type">{offer.type}</span>
                <span className="offer-amount">{offer.amount}</span>
              </div>
              <span className="offer-icon">
                <Gift size={21} />
              </span>
              <h3>{offer.title}</h3>
              <p>{offer.detail}</p>
              <div className="offer-code-row">
                <span>
                  <small>SAMPLE CODE</small>
                  <b>{offer.code}</b>
                </span>
                <button
                  type="button"
                  className="offer-copy"
                  onClick={() => copyCode(offer.code)}
                  aria-label={`Copy ${offer.code} sample promo code`}
                >
                  {copied === offer.code ? (
                    <>
                      <Check size={15} /> Copied
                    </>
                  ) : (
                    <>
                      <Copy size={15} /> Copy code
                    </>
                  )}
                </button>
              </div>
            </article>
          ))}
        </div>
        <section className="offer-how">
          <span className="offer-icon">
            <ShieldCheck size={21} />
          </span>
          <div>
            <h3>How sample offers work</h3>
            <p>
              These codes demonstrate a promotional UI only. There is no
              checkout or discount calculation connected to these sample codes.
              Actual eligibility, validity dates, and terms would need to be
              configured before real use.
            </p>
          </div>
          <Link to="/tariff">
            View tariff estimates <ArrowRight size={15} />
          </Link>
        </section>
      </main>
      <footer className="inner-footer">
        <span>EV RENTAL HUB · Sample promotions only</span>
        <Link to="/">
          Back to bikes <ArrowRight size={14} />
        </Link>
        <PhotoCredits />
      </footer>
    </div>
  );
}
