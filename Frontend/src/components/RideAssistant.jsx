import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Bot,
  ChevronDown,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";

const QUICK_QUESTIONS = [
  "Show available bikes",
  "Rental prices",
  "Find a swap hub",
];

function answerFor(question, { bikes, hubs }) {
  const text = question.toLowerCase();
  if (
    text.includes("price") ||
    text.includes("tariff") ||
    text.includes("cost") ||
    text.includes("rate")
  ) {
    return {
      text: "I can show the sample rental estimates by bike and duration. They are demo prices, not a confirmed quote.",
      link: "/tariff",
      label: "View tariff estimates",
    };
  }
  if (
    text.includes("offer") ||
    text.includes("discount") ||
    text.includes("coupon") ||
    text.includes("promo")
  ) {
    return {
      text: "There are sample promo codes on the offers page. They are for demonstrating the interface and do not apply to a real checkout.",
      link: "/offers",
      label: "See sample offers",
    };
  }
  if (
    text.includes("hub") ||
    text.includes("swap") ||
    text.includes("battery station")
  ) {
    return {
      text: `There are ${hubs.length} sample swap-hub areas listed for Hyderabad, including ${hubs
        .slice(0, 3)
        .map((hub) => hub.area)
        .join(", ")}. These are demo locations, not confirmed stations.`,
      link: "/#hubs",
      label: "Explore sample hubs",
    };
  }
  if (
    text.includes("book") ||
    text.includes("rent") ||
    text.includes("reserve")
  ) {
    return {
      text: "Choose an available bike and sign in as a customer to send a demo booking request. No real payment is processed.",
      link: "/#bikes",
      label: "Browse available bikes",
    };
  }
  if (
    text.includes("available") ||
    text.includes("bike") ||
    text.includes("scooter") ||
    text.includes("ride")
  ) {
    const available = bikes.filter((bike) => bike.status === "Available");
    const names = available
      .slice(0, 3)
      .map((bike) => `${bike.brand} ${bike.model}`)
      .join(", ");
    const availabilityText = available.length
      ? `${available.length} bikes are currently marked available in the sample fleet${names ? `, including ${names}` : ""}. Availability is demo data.`
      : "No bikes are currently marked available in the sample fleet. Availability is demo data.";
    return {
      text: availabilityText,
      link: "/#bikes",
      label: "Browse available bikes",
    };
  }
  return {
    text: "I can help you find sample bikes, compare demo tariff estimates, explore promo examples, or locate sample battery-swap hubs. What would you like to know?",
    link: "/tariff",
    label: "Explore the tariff",
  };
}

export default function RideAssistant({ bikes, hubs }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState([
    { id: 1, from: "assistant", ...answerFor("", { bikes, hubs }) },
  ]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, open]);

  const send = (value = draft) => {
    const text = value.trim();
    if (!text) return;
    const id = Date.now();
    setMessages((current) => [
      ...current,
      { id, from: "user", text },
      { id: id + 1, from: "assistant", ...answerFor(text, { bikes, hubs }) },
    ]);
    setDraft("");
  };

  return (
    <aside
      className={`ride-assistant ${open ? "is-open" : ""}`}
      aria-label="EV ride assistant"
    >
      {open && (
        <section
          className="assistant-panel"
          aria-label="EV ride assistant chat"
        >
          <header className="assistant-header">
            <span className="assistant-avatar">
              <Bot size={19} />
            </span>
            <span>
              <b>EV ride assistant</b>
              <small>
                <span /> Demo AI · instant help
              </small>
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
            >
              <X size={17} />
            </button>
          </header>
          <div className="assistant-demo-note">
            <Sparkles size={13} /> Helpful answers from your sample rental data
          </div>
          <div className="assistant-messages" aria-live="polite">
            {messages.map((message) => (
              <div
                className={`assistant-message ${message.from}`}
                key={message.id}
              >
                <p>{message.text}</p>
                {message.link && (
                  <Link to={message.link} onClick={() => setOpen(false)}>
                    {message.label} <span>→</span>
                  </Link>
                )}
              </div>
            ))}
            <div ref={endRef} />
          </div>
          {messages.length < 3 && (
            <div className="assistant-quick">
              {QUICK_QUESTIONS.map((question) => (
                <button
                  type="button"
                  key={question}
                  onClick={() => send(question)}
                >
                  {question}
                </button>
              ))}
            </div>
          )}
          <form
            className="assistant-form"
            onSubmit={(event) => {
              event.preventDefault();
              send();
            }}
          >
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Ask about bikes, prices..."
              aria-label="Message the EV ride assistant"
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={!draft.trim()}
            >
              <Send size={16} />
            </button>
          </form>
          <p className="assistant-disclaimer">
            Demo assistant; it does not contact an AI service or process
            bookings.
          </p>
        </section>
      )}
      <button
        className="assistant-launcher"
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Close EV ride assistant" : "Open EV ride assistant"}
      >
        {open ? (
          <ChevronDown size={20} />
        ) : (
          <>
            <MessageCircle size={20} />
            <span>Ask our ride assistant</span>
          </>
        )}
      </button>
    </aside>
  );
}
