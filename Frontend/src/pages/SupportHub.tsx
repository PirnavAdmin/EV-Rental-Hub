import Safety from "./Safety";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BatteryCharging,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Copy,
  CreditCard,
  Flag,
  Gauge,
  Headphones,
  LifeBuoy,
  Mail,
  MessageCircle,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Star,
  Ticket,
  Trash2,
  User,
  Wrench,
  X,
} from "lucide-react";
import { Modal, PageHeader, Field, StatusBadge } from "../components/ui";
import { useApp } from "../context/AppContext";
import {
  ApiError,
  apiFetch,
  customerConnection,
  getAuthToken,
} from "../services/adminApi";
import { readDamage, message } from "../services/bikeService";
import {
  faqCategories,
  languages,
  localizedFaqs,
  translate,
  type FaqCategory,
  type Language,
  type Label,
} from "./helpText";
import {
  draftStorageKey,
  formatSupportRequestMessage,
  issueTemplates,
  SUPPORT_CONTACT,
  type OfflineDraft,
} from "./support/supportData";
import { HubAssistance } from "./support/HubAssistance";
import { BookingAttachmentPicker } from "./support/BookingAttachmentPicker";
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
  if (!token) throw new ApiError(401, "Sign in again.");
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
    throw new Error("Support unavailable.");
  return result;
}

function readOfflineDraft(userId?: string | null): OfflineDraft | null {
  try {
    const raw = localStorage.getItem(draftStorageKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.subject === "string" ? parsed : null;
  } catch {
    return null;
  }
}

export default function SupportHub({
  admin = false,
  initial = "all",
}: {
  admin?: boolean;
  initial?: Kind | "all";
}) {
  const { session, toast } = useApp();
  const userId = session?.role === "customer" ? session.userId : null;
  const safety = initial === "incident";
  const isCustomerHelp = !admin && !safety;

  const [lang, setLang] = useState<Language>(() => {
    const value = localStorage.getItem("evhub_help_lang");
    return value === "hi" || value === "te" ? value : "en";
  });
  const t = translate(admin ? "en" : lang);

  const [data, setData] = useState<Board>();
  const [selected, select] = useState("");
  const [filter, setFilter] = useState<Kind | "all">(initial);
  const [statusFilter, setStatusFilter] = useState<"all" | Thread["status"]>("all");
  const [ticketQuery, setTicketQuery] = useState("");
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">("latest");
  const [creating, create] = useState<Kind>();
  const [version, setVersion] = useState(0);
  const [error, setError] = useState("");
  const [failure, setFailure] = useState("");
  const [authError, setAuthError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [staff, setStaff] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});

  // Guided template & offline draft state (Customer Help & Support only)
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [attachedBooking, setAttachedBooking] = useState("");
  const [formSubject, setFormSubject] = useState("");
  const [formBody, setFormBody] = useState("");
  const [previewFiles, setPreviewFiles] = useState<{ name: string; url: string }[]>([]);
  const [savedDraft, setSavedDraft] = useState<OfflineDraft | null>(() =>
    readOfflineDraft(userId),
  );
  const [faqQuery, setFaqQuery] = useState("");
  const [faqCategory, setFaqCategory] = useState<FaqCategory>("All");

  const lock = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const reload = () => setVersion((n) => n + 1);

  useEffect(() => {
    setSavedDraft(readOfflineDraft(userId));
  }, [userId]);

  useEffect(() => {
    return () => {
      previewFiles.forEach((f) => URL.revokeObjectURL(f.url));
    };
  }, [previewFiles]);

  const activeTemplate = useMemo(
    () => issueTemplates.find((x) => x.id === selectedTemplateId),
    [selectedTemplateId],
  );

  const current = data?.threads.find((r) => r.id === selected);
  const online = !!data?.online && !failure;

  const filteredThreads = useMemo(() => {
    const q = ticketQuery.trim().toLowerCase();
    const list = (data?.threads ?? []).filter((r) => {
      if (filter !== "all" && r.kind !== filter) return false;
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (q && !`${r.id} ${r.subject} ${r.kind}`.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) =>
      sortOrder === "latest"
        ? b.updated.localeCompare(a.updated)
        : a.updated.localeCompare(b.updated),
    );
  }, [data?.threads, filter, statusFilter, ticketQuery, sortOrder]);

  const filteredFaqs = useMemo(() => {
    const q = faqQuery.trim().toLowerCase();
    return localizedFaqs.filter((item) => {
      if (faqCategory !== "All" && item.category !== faqCategory) return false;
      if (!q) return true;
      return `${item.q[lang]} ${item.a[lang]} ${item.category}`.toLowerCase().includes(q);
    });
  }, [faqCategory, faqQuery, lang]);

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
            throw new Error("Support unavailable.");
          if (!ctrl.signal.aborted) {
            setData(result);
            setFailure("");
            setAuthError(false);
          }
        } catch (e) {
          if (!ctrl.signal.aborted) {
            setAuthError(e instanceof ApiError && e.status === 401);
            setFailure(message(e));
          }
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

  const supportPhone = data?.contact?.supportPhone || SUPPORT_CONTACT.phoneDisplay;
  const supportEmail = data?.contact?.supportEmail || SUPPORT_CONTACT.email;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast("success", `${label} copied`, "Ready to paste into email or chat.");
    } catch {
      toast("warning", "Copy unavailable", "Please select and copy manually.");
    }
  };

  const openComposer = (kind: Kind) => {
    setError("");
    setPreviewFiles((prev) => {
      prev.forEach((f) => URL.revokeObjectURL(f.url));
      return [];
    });
    if (kind === "chat" || kind === "callback") {
      setFormSubject(activeTemplate ? activeTemplate.subject[lang] : t(kind));
    } else {
      setFormSubject(activeTemplate ? activeTemplate.subject[lang] : "");
    }
    setFormBody("");
    create(kind);
  };

  const saveDraftLocally = (kind: "ticket" | "complaint" | "callback") => {
    const next: OfflineDraft = {
      kind,
      categoryLabel: activeTemplate ? activeTemplate.label.en : kind,
      subject: formSubject.trim() || t(kind),
      body: formBody.trim(),
      bookingSummary: attachedBooking || undefined,
      savedAtIso: new Date().toISOString(),
    };
    setSavedDraft(next);
    try {
      localStorage.setItem(draftStorageKey(userId), JSON.stringify(next));
      toast("success", "Draft saved locally", "Not submitted — retry when service is back.");
    } catch {
      toast("warning", "Unable to store draft", "Copy the request details instead.");
    }
  };

  const clearSavedDraft = () => {
    setSavedDraft(null);
    try {
      localStorage.removeItem(draftStorageKey(userId));
    } catch {
      /* Ignore storage errors. */
    }
  };

  const buildQuickMailto = (subject: string, body: string) =>
    `mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  const quickMessageSample = formatSupportRequestMessage(
    savedDraft ?? {
      kind: "ticket",
      categoryLabel: activeTemplate?.label.en || "General Support",
      subject: activeTemplate?.subject.en || "EV Rental Hub Support Enquiry",
      body: formBody.trim() || "[Describe your issue here — do not include OTPs or card numbers]",
      bookingSummary: attachedBooking || undefined,
      savedAtIso: new Date().toISOString(),
    },
  );

  const changeFilter = (value: Kind | "all") => {
    setFilter(value);
    select("");
    setError("");
  };

  const handleFileChange = (files: FileList | null) => {
    setPreviewFiles((prev) => {
      prev.forEach((f) => URL.revokeObjectURL(f.url));
      return [];
    });
    if (!files?.length) return;
    const picked = Array.from(files).slice(0, 3);
    const bad = picked.find(
      (f) => !["image/jpeg", "image/png"].includes(f.type) || f.size > 1024 * 1024,
    );
    if (bad) {
      setError("Each photo must be a JPG or PNG under 1 MB (max 3 files).");
      return;
    }
    setError("");
    setPreviewFiles(picked.map((f) => ({ name: f.name, url: URL.createObjectURL(f) })));
  };

  const quickShortcuts = [
    { icon: Wrench, title: "Bike Service", desc: "Find a technician", to: "/customer/tracking" },
    { icon: BatteryCharging, title: "Battery Hubs", desc: "Swap & charging map", to: "/customer/hubs" },
    { icon: CreditCard, title: "Check Payments", desc: "Status & receipts", to: "/customer/payments" },
    { icon: LifeBuoy, title: "Safety & SOS", desc: "Emergency contacts", to: "/customer/safety" },
    { icon: Gauge, title: "Active Rental", desc: "Countdown & battery", to: "/customer/active" },
    { icon: CalendarDays, title: "My Bookings", desc: "Upcoming & past", to: "/customer/bookings" },
    { icon: User, title: "Account Settings", desc: "Profile & theme", to: "/customer/profile" },
  ];

  return (
    <div className="help-hub" lang={admin ? "en" : lang}>
      {/* 1 & 2. Header + Language Selector + Service Status */}
      <PageHeader
        eyebrow={isCustomerHelp ? t("centreLabel") : "EV Rental Hub"}
        title={admin ? "Support inbox" : safety ? "Safety & SOS" : t("title")}
        subtitle={isCustomerHelp ? t("centreSubtitle") : undefined}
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
              <>
                {isCustomerHelp && (
                  <span
                    className={`sup-status-pill ${
                      failure
                        ? "is-offline"
                        : online
                          ? "is-online"
                          : data
                            ? "is-away"
                            : "is-loading"
                    }`}
                  >
                    <i aria-hidden="true" />
                    {failure
                      ? "Service Unavailable"
                      : !data
                        ? t("connecting")
                        : online
                          ? t("online")
                          : t("offline")}
                  </span>
                )}
                <select
                  className="input-control"
                  value={lang}
                  aria-label="Language"
                  onChange={(e) => {
                    const next = e.target.value as Language;
                    setLang(next);
                    localStorage.setItem("evhub_help_lang", next);
                  }}
                >
                  {Object.entries(languages).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </>
            )}
            <button aria-label={t("retry")} className="icon-btn" onClick={reload}>
              <RefreshCw size={16} />
            </button>
          </div>
        }
      />

      {isCustomerHelp && (
        <div className="sup-hours-strip">
          <Clock3 size={13} aria-hidden="true" />
          <span>Support hours: <strong>{SUPPORT_CONTACT.hours}</strong> · Languages: English, తెలుగు, हिन्दी</span>
        </div>
      )}

      {/* 3. Emergency Assistance Callout */}
      {isCustomerHelp && (
        <section className="sup-emergency" aria-label={t("emergencyTitle")}>
          <div className="sup-emergency-copy">
            <span className="sup-emergency-icon" aria-hidden="true">
              <ShieldAlert size={20} />
            </span>
            <div>
              <h3>{t("emergencyTitle")}</h3>
              <p>{t("emergencyBody")}</p>
            </div>
          </div>
          <div className="sup-emergency-actions">
            <a href={`tel:${SUPPORT_CONTACT.emergencyNumber}`} className="btn btn-danger btn-sm">
              <Phone size={13} aria-hidden="true" /> Call {SUPPORT_CONTACT.emergencyNumber}
            </a>
            <Link to="/customer/safety" className="btn btn-ghost btn-sm">
              <LifeBuoy size={13} aria-hidden="true" /> {t("emergencySosBtn")}
            </Link>
          </div>
        </section>
      )}

      {/* 4. Intelligent Offline / API Fallback Notice */}
      {failure && (
        <div className={`sup-offline-panel ${authError ? "is-auth" : ""}`} role="alert">
          <div className="sup-offline-head">
            <AlertTriangle size={20} aria-hidden="true" />
            <div>
              <h3>{authError ? t("authExpiredTitle") : t("serviceDownTitle")}</h3>
              <p>{authError ? t("authExpiredBody") : t("serviceDownBody")}</p>
            </div>
          </div>
          <div className="sup-offline-actions">
            <a href={SUPPORT_CONTACT.phoneHref} className="btn btn-primary btn-sm">
              <Phone size={13} aria-hidden="true" /> {t("callSupport")}
            </a>
            <a
              href={buildQuickMailto("EV Rental Hub Support Request", quickMessageSample)}
              className="btn btn-ghost btn-sm"
            >
              <Mail size={13} aria-hidden="true" /> {t("emailSupport")}
            </a>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => copyText(quickMessageSample, "Request details")}
            >
              <Copy size={13} aria-hidden="true" /> {t("copyDetails")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={reload}>
              <RefreshCw size={13} aria-hidden="true" /> {t("retryConn")}
            </button>
          </div>
        </div>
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

      {/* 5. Direct Contact Cards (Customer Help only) */}
      {isCustomerHelp && (
        <div className="sup-contact-grid">
          <article className="sup-contact-card">
            <span className="sup-contact-icon is-yellow" aria-hidden="true">
              <Phone size={18} />
            </span>
            <div>
              <h3>{t("callSupport")}</h3>
              <strong>{supportPhone}</strong>
              <small>{SUPPORT_CONTACT.hours}</small>
            </div>
            <a href={`tel:${supportPhone.replace(/\s+/g, "")}`} className="btn btn-primary btn-sm">
              Call
            </a>
          </article>

          <article className="sup-contact-card">
            <span className="sup-contact-icon is-blue" aria-hidden="true">
              <Mail size={18} />
            </span>
            <div>
              <h3>{t("emailSupport")}</h3>
              <strong>{supportEmail}</strong>
              <small>Pre-filled email draft</small>
            </div>
            <a
              href={buildQuickMailto("EV Rental Hub Support Request", quickMessageSample)}
              className="btn btn-ghost btn-sm"
            >
              Email
            </a>
          </article>

          <article className="sup-contact-card">
            <span className="sup-contact-icon is-green" aria-hidden="true">
              <Copy size={18} />
            </span>
            <div>
              <h3>{t("copySupportMsg")}</h3>
              <strong>Formatted summary</strong>
              <small>No OTPs or card details</small>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => copyText(quickMessageSample, "Support message")}
            >
              Copy
            </button>
          </article>

          <article className="sup-contact-card">
            <span className="sup-contact-icon" aria-hidden="true">
              <PhoneCall size={18} />
            </span>
            <div>
              <h3>{t("callback")}</h3>
              <strong>Registered phone</strong>
              <small>{failure ? "Save offline draft" : "Preferred IST slot"}</small>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => openComposer("callback")}
            >
              Request
            </button>
          </article>
        </div>
      )}

      {/* 6. Self-Service Quick Actions */}
      {isCustomerHelp && (
        <section className="card card-pad" aria-labelledby="sup-quick-heading">
          <h3 id="sup-quick-heading">{t("quickResolve")}</h3>
          <div className="sup-quick-grid">
            {quickShortcuts.map((s) => (
              <Link key={s.to} to={s.to} className="sup-quick-card">
                <span aria-hidden="true">
                  <s.icon size={16} />
                </span>
                <div>
                  <strong>{s.title}</strong>
                  <small>{s.desc}</small>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 7. Guided Issue Category Templates */}
      {isCustomerHelp && (
        <section className="card card-pad" aria-labelledby="sup-guided-heading">
          <h3 id="sup-guided-heading">{t("guidedTitle")}</h3>
          <div className="sup-template-grid">
            {issueTemplates.map((tpl) => {
              const active = selectedTemplateId === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  aria-pressed={active}
                  className={`sup-template-chip ${active ? "is-active" : ""}`}
                  onClick={() => setSelectedTemplateId(active ? "" : tpl.id)}
                >
                  {tpl.label[lang]}
                </button>
              );
            })}
          </div>
          {activeTemplate && (
            <div className="sup-template-guide">
              <div>
                <strong>{activeTemplate.subject[lang]}</strong>
                <p>{activeTemplate.guidance[lang]}</p>
                <small>
                  Suggested details: {activeTemplate.suggestedFields[lang].join(" · ")}
                </small>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => openComposer(activeTemplate.recommendedChannel)}
              >
                Start {t(activeTemplate.recommendedChannel)}
              </button>
            </div>
          )}
        </section>
      )}

      {/* 8. Ticket / Complaint / Callback / Live Chat Cards */}
      {data && !safety && !isCustomerHelp && (
        <div className="help-row">
          <Headphones size={18} />
          <strong className={online ? "status status-success" : "muted"}>
            {online ? t("online") : t("offline")}
          </strong>
        </div>
      )}

      {!admin && !safety && (
        <div className="help-kinds">
          {(Object.keys(kinds) as (keyof typeof kinds)[]).map((k) => {
            const Icon = kinds[k];
            const chatDisabled = k === "chat" && !online;
            return (
              <button
                key={k}
                className="card card-pad"
                disabled={chatDisabled}
                title={
                  chatDisabled
                    ? "Live chat is offline or support messaging is unavailable — use a ticket or call support."
                    : undefined
                }
                onClick={() => openComposer(k)}
              >
                <Icon size={20} />
                <div>
                  <span>{t(k)}</span>
                  <small style={{ display: "block", fontWeight: 500 }}>
                    {chatDisabled ? "Offline" : failure ? "Save draft" : "Open form"}
                  </small>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 9. Saved Offline Draft Banner */}
      {isCustomerHelp && savedDraft && (
        <section className="sup-draft-card" aria-label={t("savedDraftBadge")}>
          <div className="sup-draft-head">
            <StatusBadge status="Offline Draft" />
            <strong>{t("savedDraftBadge")}</strong>
            <button type="button" className="link-btn" onClick={clearSavedDraft}>
              <Trash2 size={13} aria-hidden="true" /> {t("clearDraft")}
            </button>
          </div>
          <p className="small">
            <strong>{savedDraft.subject}</strong> — {savedDraft.body || "No description entered yet."}
          </p>
          {savedDraft.bookingSummary && (
            <small className="sup-attach-preview">{savedDraft.bookingSummary}</small>
          )}
          <div className="help-row">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() =>
                copyText(formatSupportRequestMessage(savedDraft), "Draft request")
              }
            >
              <Copy size={13} aria-hidden="true" /> {t("copyDetails")}
            </button>
            <a
              href={buildQuickMailto(
                savedDraft.subject,
                formatSupportRequestMessage(savedDraft),
              )}
              className="btn btn-ghost btn-sm"
            >
              <Mail size={13} aria-hidden="true" /> {t("openEmailDraft")}
            </a>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setFormSubject(savedDraft.subject);
                setFormBody(savedDraft.body);
                setAttachedBooking(savedDraft.bookingSummary ?? "");
                create(savedDraft.kind);
              }}
            >
              <RefreshCw size={13} aria-hidden="true" /> Review / Retry
            </button>
          </div>
        </section>
      )}

      {!creating && error && <p role="alert" className="form-error boxed">{error}</p>}

      {/* 10. Advanced Ticket History & Conversations */}
      <div className="help-columns">
        <section className="card card-pad">
          <h3>{safety ? "Incident history" : t("history")}</h3>

          <div className="sup-conv-filters">
            <div className="search-input">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                value={ticketQuery}
                onChange={(e) => setTicketQuery(e.target.value)}
                placeholder="Search ID or subject..."
                aria-label="Search conversations"
              />
              {ticketQuery && (
                <button
                  type="button"
                  aria-label={t("clearSearch")}
                  onClick={() => setTicketQuery("")}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <div className="sup-filter-row">
              <select
                aria-label="Conversation category"
                className="input-control"
                value={filter}
                onChange={(e) => changeFilter(e.target.value as Kind | "all")}
              >
                {(
                  ["all", "ticket", "complaint", "callback", "chat", "incident"] as const
                ).map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Status filter"
                className="input-control"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as "all" | Thread["status"])
                }
              >
                <option value="all">All statuses</option>
                <option value="Open">{t("Open")}</option>
                <option value="In review">{t("In review")}</option>
                <option value="Resolved">{t("Resolved")}</option>
              </select>

              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setSortOrder((s) => (s === "latest" ? "oldest" : "latest"))}
              >
                {sortOrder === "latest" ? "Latest" : "Oldest"}
              </button>
            </div>
          </div>

          <div className="help-list">
            {filteredThreads.map((row) => (
              <button
                key={row.id}
                aria-pressed={selected === row.id}
                disabled={busy}
                onClick={() => {
                  select(row.id);
                  setError("");
                }}
              >
                <div className="between">
                  <small>
                    {row.id} · {t(row.kind)}
                  </small>
                  <StatusBadge status={row.status} />
                </div>
                <strong>{row.subject}</strong>
                <small>
                  {admin && row.customer + " · "}
                  {date(row.updated)}
                </small>
              </button>
            ))}
          </div>
          {data && !filteredThreads.length && <p className="muted small">{t("empty")}</p>}
          {!data && failure && (
            <p className="muted small">
              Conversations are unavailable while the support service is offline.
            </p>
          )}
        </section>

        <section className="card card-pad">
          {!current ? (
            <p className="muted">{t("choose")}</p>
          ) : (
            <>
              <div className="help-row between">
                <strong>{current.subject}</strong>
                <StatusBadge status={current.status} />
              </div>
              <small>
                {current.id} · {languages[current.language]} {current.customer}
              </small>
              {current.phone && (
                <a className="btn btn-secondary btn-sm" href={"tel:" + current.phone}>
                  <PhoneCall size={15} /> {current.phone}
                </a>
              )}
              {current.photos > 0 && (
                <button
                  className="link-btn"
                  disabled={busy}
                  onClick={() =>
                    run(async () =>
                      setPhotos(await help<string[]>("/" + selected + "/photos")),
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
                      <Send size={15} /> {t("send")}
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
                <div className="sup-resolved-box">
                  <div className="help-row">
                    {!admin && (
                      <button
                        disabled={busy}
                        className="btn btn-secondary btn-sm"
                        onClick={() => update("reopen")}
                      >
                        {t("reopen")}
                      </button>
                    )}
                    {current.rating ? (
                      <span className="status status-success">
                        <CheckCircle2 size={12} aria-hidden="true" /> Rated{" "}
                        {current.rating}/5
                      </span>
                    ) : (
                      !admin && (
                        <div className="help-row">
                          <span className="small">
                            <strong>{t("rate")}</strong>
                          </span>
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
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {/* 11. Nearby Hyderabad Hub Assistance */}
      {isCustomerHelp && <HubAssistance lang={lang} />}

      {/* 12. Searchable Multilingual FAQ Centre */}
      {isCustomerHelp && (
        <section className="card card-pad" aria-labelledby="sup-faq-heading">
          <div className="sup-section-head">
            <div>
              <h3 id="sup-faq-heading">{t("faq")}</h3>
              <small>
                {filteredFaqs.length} of {localizedFaqs.length} questions ·{" "}
                {languages[lang]}
              </small>
            </div>
            <div className="search-input sup-faq-search">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
                placeholder={t("faqSearch")}
                aria-label={t("faqSearch")}
              />
              {faqQuery && (
                <button
                  type="button"
                  aria-label={t("clearSearch")}
                  onClick={() => setFaqQuery("")}
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="sup-faq-tabs" role="tablist" aria-label="FAQ categories">
            {faqCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={faqCategory === cat.id}
                className={`sup-template-chip ${faqCategory === cat.id ? "is-active" : ""}`}
                onClick={() => setFaqCategory(cat.id)}
              >
                {cat.label[lang]}
              </button>
            ))}
          </div>

          {filteredFaqs.length > 0 ? (
            filteredFaqs.map((faq) => (
              <details key={faq.id}>
                <summary>{faq.q[lang]}</summary>
                <p className="sup-faq-answer">{faq.a[lang]}</p>
                {faq.linkTo && faq.linkLabel && (
                  <Link className="link-btn" to={faq.linkTo}>
                    {faq.linkLabel[lang]} →
                  </Link>
                )}
              </details>
            ))
          ) : (
            <div className="sup-faq-empty">
              <p>{t("noFaqResults")}</p>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setFaqQuery("");
                  setFaqCategory("All");
                }}
              >
                {t("clearSearch")}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Composer Modal (Ticket / Complaint / Callback / Chat) */}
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
              if (failure) {
                if (creating !== "chat" && creating !== "incident") saveDraftLocally(creating);
                create(undefined);
                return;
              }
              const form = e.currentTarget;
              void run(async () => {
                const f = new FormData(form);
                const images = await readDamage(
                  form.querySelector<HTMLInputElement>("input[type=file]")
                    ?.files ?? null,
                );
                const fullBody = [
                  attachedBooking ? `[${attachedBooking}]` : null,
                  String(f.get("body") ?? ""),
                ]
                  .filter(Boolean)
                  .join("\n\n");
                const result = await help<{ id: string }>("", {
                  kind: creating,
                  language: lang,
                  subject: f.get("subject"),
                  body: fullBody,
                  images,
                });
                if (!result.id) throw new Error("Support unavailable.");
                clearSavedDraft();
                setAttachedBooking("");
                create(undefined);
                setFilter("all");
                select(result.id);
              });
            }}
          >
            {failure && (
              <div className="sup-offline-panel" role="status">
                <strong>Offline draft mode</strong>
                <p className="small">
                  Support messaging API is currently unavailable. Saving stores a local
                  draft — it will <strong>not</strong> be submitted until you retry online.
                </p>
              </div>
            )}

            <Field label={t("subject")}>
              <input
                name="subject"
                maxLength={150}
                required
                value={formSubject}
                onChange={(e) => setFormSubject(e.target.value)}
              />
            </Field>
            {creating === "callback" && <p className="small muted">{t("time")}</p>}

            {isCustomerHelp && creating !== "chat" && (
              <BookingAttachmentPicker
                lang={lang}
                value={attachedBooking}
                onChange={setAttachedBooking}
              />
            )}

            <Field label={t("message")}>
              <textarea
                name="body"
                required
                rows={4}
                maxLength={1000}
                value={formBody}
                onChange={(e) => setFormBody(e.target.value)}
              />
            </Field>

            {creating !== "chat" && (
              <Field label={t("files")}>
                <input
                  type="file"
                  accept="image/jpeg,image/png"
                  multiple
                  onChange={(e) => handleFileChange(e.target.files)}
                />
                {previewFiles.length > 0 && (
                  <div className="sup-photo-previews">
                    {previewFiles.map((f) => (
                      <div key={f.url} className="sup-photo-thumb">
                        <img src={f.url} alt={f.name} />
                        <small>{f.name}</small>
                      </div>
                    ))}
                  </div>
                )}
              </Field>
            )}

            <small>{t("privacy")}</small>
            {error && <p role="alert" className="form-error">{error}</p>}

            <div className="help-row">
              <button className="btn btn-primary" disabled={busy}>
                {busy
                  ? t("loading")
                  : failure && creating !== "chat"
                    ? t("saveDraftOffline")
                    : t("send")}
              </button>
              {creating !== "chat" && creating !== "incident" && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => saveDraftLocally(creating)}
                >
                  {t("saveDraftOffline")}
                </button>
              )}
            </div>
          </form>
        </Modal>
      )}

      <Modal open={photos.length > 0} title={t("show")} onClose={() => setPhotos([])}>
        {photos.map((src, i) => (
          <img key={i} src={src} alt={t("show") + " " + (i + 1)} />
        ))}
      </Modal>
    </div>
  );
}
