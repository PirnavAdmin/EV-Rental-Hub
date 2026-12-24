import Safety from "./Safety";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Ticket,
  Headphones,
  MessageCircle,
  PhoneCall,
  Flag,
  Send,
  Star,
  RefreshCw,
} from "lucide-react";
import { Modal, PageHeader, Field } from "../components/ui";
import {
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../services/adminApi";
import { readDamage, message } from "../services/bikeService";
import { languages, translate, type Language, type Label } from "./helpText";
import "./support.css";

const kinds = {
  ticket: Ticket,
  complaint: Flag,
  callback: PhoneCall,
  chat: MessageCircle,
};
type Kind = keyof typeof kinds | "incident";
type Thread = {
  id: string;
  kind: Kind;
  subject: string;
  language: Language;
  status: "Open" | "In review" | "Resolved";
  rating?: number;
  updated: string;
  photos: number;
  customer?: string;
  phone?: string;
};
type Board = {
  online: boolean;
  threads: Thread[];
  posts: {
    id: number;
    thread: string;
    body: string;
    sent: string;
    sender: "customer" | "agent" | "status";
  }[];
  contact?: { supportPhone: string; supportEmail: string };
};
async function help<T>(path: string, body?: object, signal?: AbortSignal) {
  const token = getAuthToken();
  if (!token) throw Error("Sign in again.");
  const result = await apiFetch<T>(
    "/customer/help" + path,
    {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      headers: { Accept: "application/json" },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
        : AbortSignal.timeout(30000),
    },
    { ...customerConnection, token },
  );
  if (!result || typeof result !== "object" || getAuthToken() !== token)
    throw Error("Support unavailable.");
  return result;
}
export default function SupportHub({
  admin = false,
  initial = "all",
}: {
  admin?: boolean;
  initial?: Kind | "all";
}) {
  const safety = initial === "incident";
  const [lang, setLang] = useState<Language>(() => {
    const value = localStorage.getItem("evhub_help_lang");
    return value === "hi" || value === "te" ? value : "en";
  });
  const t = translate(admin ? "en" : lang);
  const [data, setData] = useState<Board>(),
    [selected, select] = useState(""),
    [filter, setFilter] = useState(initial),
    [creating, create] = useState<Kind>(),
    [version, setVersion] = useState(0);
  const [error, setError] = useState(""),
    [failure, setFailure] = useState(""),
    [busy, setBusy] = useState(false),
    [staff, setStaff] = useState(false),
    [photos, setPhotos] = useState<string[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const lock = useRef(false),
    log = useRef<HTMLDivElement>(null);
  const reload = () => setVersion((n) => n + 1);
  const current = data?.threads.find((r) => r.id === selected);
  const list =
    data?.threads.filter((r) => filter === "all" || filter === r.kind) ?? [];
  const online = data?.online && !failure;
  const date = (v: string) =>
    new Date(v + "Z").toLocaleString(admin ? "en-IN" : lang + "-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  useEffect(() => {
    const ctrl = new AbortController();
    let timer: number;
    async function refresh() {
      if (!document.hidden) {
        try {
          const result = await help<Board>(
            "?selected=" + encodeURIComponent(selected),
            undefined,
            ctrl.signal,
          );
          if (!Array.isArray(result.threads))
            throw Error("Support unavailable.");
          if (!ctrl.signal.aborted) {
            setData(result);
            setFailure("");
          }
        } catch (e) {
          if (!ctrl.signal.aborted) setFailure(message(e));
        }
      }
      if (!ctrl.signal.aborted)
        timer = window.setTimeout(refresh, selected || admin ? 4000 : 12000);
    }
    timer = window.setTimeout(refresh, 0);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [selected, version, admin]);
  useEffect(() => {
    if (!admin || !staff) return;
    let ended = false;
    async function ping() {
      if (document.hidden) return;
      try {
        await help("/presence", { online: true });
        if (!ended) reload();
      } catch (e) {
        if (!ended) {
          setError(message(e));
          setStaff(false);
        }
      }
    }
    void ping();
    const timer = setInterval(ping, 15000);
    return () => {
      ended = true;
      clearInterval(timer);
      void help("/presence", { online: false }).catch(() => {});
    };
  }, [admin, staff]);
  const last = data?.posts.at(-1)?.id;
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [last, selected]);
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
      reload();
    } catch (e) {
      setError(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function update(action: string, stars?: number) {
    void run(async () => {
      await help("/" + selected, {
        action,
        stars,
        body: action === "reply" ? draft[selected] : undefined,
      });
      if (action === "reply") setDraft((d) => ({ ...d, [selected]: "" }));
    });
  }
  const changeFilter = (value: typeof filter) => {
    setFilter(value);
    select("");
    setError("");
  };
  const contact = data?.contact;
  return (
    <div className="help-hub" lang={admin ? "en" : lang}>
      <PageHeader
        eyebrow="EV Rental Hub"
        title={admin ? "Support inbox" : safety ? "Safety & SOS" : t("title")}
        actions={
          <div className="help-row">
            {admin ? (
              <button
                className="btn btn-primary"
                aria-pressed={staff}
                onClick={() => setStaff(!staff)}
              >
                {staff ? "Go offline" : "Accept live chats"}
              </button>
            ) : (
              <select
                className="input-control"
                value={lang}
                aria-label="Language"
                onChange={(e) => {
                  setLang(e.target.value as Language);
                  localStorage.setItem("evhub_help_lang", e.target.value);
                }}
              >
                {Object.entries(languages).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            )}
            <button
              aria-label={t("retry")}
              className="icon-btn"
              onClick={reload}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        }
      />
      {failure && (
        <p role="alert">
          {failure}{" "}
          <button className="link-btn" onClick={reload}>
            {t("retry")}
          </button>
        </p>
      )}
      {!failure && !data && <p role="status">{t("loading")}</p>}
      {safety && (
        <Safety
          language={lang}
          onReport={(id) => {
            setFilter("incident");
            select(id);
            reload();
          }}
        />
      )}
      {data && !safety && (
        <div className="help-row">
          <Headphones size={18} />
          <strong className={online ? "status status-success" : "muted"}>
            {online ? t("online") : t("offline")}
          </strong>
          {!admin && (
            <>
              {contact?.supportPhone && (
                <a href={"tel:" + contact.supportPhone} className="link-btn">
                  {contact.supportPhone}
                </a>
              )}
              {contact?.supportEmail && (
                <a className="link-btn" href={"mailto:" + contact.supportEmail}>
                  {contact.supportEmail}
                </a>
              )}
            </>
          )}
        </div>
      )}
      {!admin && !safety && (
        <div className="help-kinds">
          {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => {
            const Icon = kinds[k];
            return (
              <button
                key={k}
                className="card card-pad"
                disabled={k === "chat" && !online}
                onClick={() => {
                  setError("");
                  create(k);
                }}
              >
                <Icon size={20} />
                {t(k)}
              </button>
            );
          })}
        </div>
      )}
      {!creating && error && <p role="alert">{error}</p>}
      <div className="help-columns">
        <section className="card card-pad">
          <h3>{safety ? "Incident history" : t("history")}</h3>
          <select
            aria-label={t("history")}
            className="input-control"
            value={filter}
            onChange={(e) => changeFilter(e.target.value as typeof filter)}
          >
            {(
              [
                "all",
                "ticket",
                "complaint",
                "callback",
                "chat",
                "incident",
              ] as const
            ).map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
          <div className="help-list">
            {list.map((row) => (
              <button
                key={row.id}
                aria-pressed={selected === row.id}
                disabled={busy}
                onClick={() => {
                  select(row.id);
                  setError("");
                }}
              >
                <small>
                  {t(row.kind)} · {t(row.status)}
                </small>
                <strong>{row.subject}</strong>
                <small>
                  {admin && row.customer + " · "}
                  {date(row.updated)}
                </small>
              </button>
            ))}
          </div>
          {data && !list.length && <p>{t("empty")}</p>}
        </section>
        <section className="card card-pad">
          {!current ? (
            <p className="muted">{t("choose")}</p>
          ) : (
            <>
              <div className="help-row">
                <strong>{current.subject}</strong>
                <span className="chip">{t(current.status)}</span>
              </div>
              <small>
                {current.id} · {languages[current.language]} {current.customer}
              </small>
              {current.phone && (
                <a className="btn btn-secondary" href={"tel:" + current.phone}>
                  <PhoneCall size={15} />
                  {current.phone}
                </a>
              )}
              {current.photos > 0 && (
                <button
                  className="link-btn"
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      setPhotos(
                        await help<string[]>("/" + selected + "/photos"),
                      ),
                    )
                  }
                >
                  {t("show")} ({current.photos})
                </button>
              )}
              <div className="help-log" role="log" ref={log}>
                {data?.posts
                  .filter((p) => p.thread === selected)
                  .map((p) => (
                    <div
                      key={p.id}
                      className={
                        p.sender === "status"
                          ? "muted"
                          : p.sender === (admin ? "agent" : "customer")
                            ? "help-me"
                            : "help-other"
                      }
                    >
                      <small>
                        {p.sender === "status"
                          ? t(p.body as Label)
                          : t(p.sender)}{" "}
                        · {date(p.sent)}
                      </small>
                      {p.sender !== "status" && <p>{p.body}</p>}
                    </div>
                  ))}
              </div>
              {current.status !== "Resolved" ? (
                <>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      update("reply");
                    }}
                    className="help-row"
                  >
                    <input
                      className="input-control"
                      aria-label={t("message")}
                      required
                      maxLength={1000}
                      placeholder={t("message")}
                      disabled={busy}
                      value={draft[selected] ?? ""}
                      onChange={(e) =>
                        setDraft({ ...draft, [selected]: e.target.value })
                      }
                    />
                    <button
                      className="btn btn-primary"
                      disabled={busy || !draft[selected]?.trim()}
                    >
                      <Send size={15} />
                      {t("send")}
                    </button>
                  </form>
                  <small>{t("privacy")}</small>
                  {admin && (
                    <div className="help-row">
                      {current.status === "Open" && (
                        <button
                          disabled={busy}
                          className="btn btn-secondary"
                          onClick={() => update("review")}
                        >
                          Start review
                        </button>
                      )}
                      <button
                        disabled={busy}
                        className="btn btn-primary"
                        onClick={() => update("resolve")}
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div className="help-row">
                  {!admin && (
                    <button
                      disabled={busy}
                      className="btn btn-secondary"
                      onClick={() => update("reopen")}
                    >
                      {t("reopen")}
                    </button>
                  )}
                  {current.rating ? (
                    <strong>{current.rating}/5</strong>
                  ) : (
                    !admin && (
                      <>
                        {t("rate")}
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            className="icon-btn"
                            aria-label={t("rate") + " " + n + "/5"}
                            disabled={busy}
                            onClick={() => update("rate", n)}
                          >
                            {n}
                            <Star size={12} />
                          </button>
                        ))}
                      </>
                    )
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </div>
      {!admin && !safety && (
        <section className="card card-pad">
          <h3>{t("faq")}</h3>
          {([1, 2, 3, 4] as const).map((n) => (
            <details key={n}>
              <summary>{t(`q${n}`)}</summary>
              <p>{t(`a${n}`)}</p>
            </details>
          ))}
          <div className="help-row">
            <Link className="link-btn" to="/customer/tracking">
              {t("repair")}
            </Link>
            <Link className="link-btn" to="/customer/hubs">
              {t("hubs")}
            </Link>
          </div>
        </section>
      )}
      {creating && (
        <Modal
          open
          title={t(creating)}
          onClose={() => {
            if (!busy) create(undefined);
          }}
        >
          <form
            className="help-hub"
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              void run(async () => {
                const f = new FormData(form),
                  images = await readDamage(
                    form.querySelector<HTMLInputElement>("input[type=file]")
                      ?.files ?? null,
                  );
                const result = await help<{ id: string }>("", {
                  kind: creating,
                  language: lang,
                  subject: f.get("subject"),
                  body: f.get("body"),
                  images,
                });
                if (!result.id) throw Error("Support unavailable.");
                create(undefined);
                setFilter("all");
                select(result.id);
              });
            }}
          >
            <Field label={t("subject")}>
              <input
                name="subject"
                maxLength={150}
                required
                defaultValue={
                  creating === "chat" || creating === "callback"
                    ? t(creating)
                    : ""
                }
              />
            </Field>
            {creating === "callback" && <p>{t("time")}</p>}
            <Field label={t("message")}>
              <textarea name="body" required rows={4} maxLength={1000} />
            </Field>
            {creating !== "chat" && (
              <Field label={t("files")}>
                <input type="file" accept="image/jpeg,image/png" multiple />
              </Field>
            )}
            <small>{t("privacy")}</small>
            {error && <p role="alert">{error}</p>}
            <button className="btn btn-primary" disabled={busy}>
              {busy ? t("loading") : t("send")}
            </button>
          </form>
        </Modal>
      )}
      <Modal
        open={photos.length > 0}
        title={t("show")}
        onClose={() => setPhotos([])}
      >
        {photos.map((src, i) => (
          <img key={i} src={src} alt={t("show") + " " + (i + 1)} />
        ))}
      </Modal>
    </div>
  );
}
