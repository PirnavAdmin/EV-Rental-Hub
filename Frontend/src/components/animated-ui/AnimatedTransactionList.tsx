/**
 * AnimatedTransactionList — adapted from Animata Transaction List
 * Source reference: https://animata.design/docs/list/transaction-list
 * Author attribution: m_jinprince (Animata, MIT)
 * Enhancements: responsive width (no w-[300px]), INR en-IN currency formatting respecting
 * transaction currency & direction (never blindly applies Math.abs()), unique LayoutGroup
 * scope per instance, restores focus on close, handles disappeared selected item on refresh,
 * never fabricates payment methods or card brands, and respects reduced motion.
 */
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "motion/react";
import clsx from "clsx";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  CreditCard,
  ReceiptText,
  X,
} from "lucide-react";
import "./animated-ui.css";

export type TransactionDirection = "credit" | "debit" | "neutral";

export interface AnimatedTransaction {
  /** Stable unique transaction ID. */
  id: string;
  /** Visible title (e.g. "Weekly EV rental"). */
  title: string;
  /** Transaction category / type label (e.g. "Rental payment", "Refund", "Payout"). */
  type: string;
  /** Actual numeric amount (negative values are preserved and formatted honestly). */
  amount: number | null | undefined;
  /** ISO currency code. Defaults to "INR". */
  currency?: string;
  /** Explicit direction if supplied by caller. */
  direction?: TransactionDirection;
  /** Actual status text (e.g. "Paid", "Pending", "Failed", "Refunded"). */
  status?: string;
  /** Optional booking / task reference ID. */
  referenceId?: string;
  /** Optional preformatted date. */
  date?: string;
  /** Optional preformatted time. */
  time?: string;
  /** Optional custom icon. */
  icon?: ReactNode;
  /** Actual payment method only (e.g. "UPI", "Debit card", "Bank transfer"). */
  paymentMethod?: string;
  /** Optional already-masked payment identifier (last 4 digits only — never full numbers). */
  maskedInfo?: string;
  /** Optional card brand only when explicitly known from backend. */
  cardBrand?: string;
}

export interface AnimatedTransactionListProps {
  transactions: readonly AnimatedTransaction[];
  /** Optional heading shown above the list. */
  heading?: string;
  /** Action label & callback for "View all" footer button (hidden when omitted). */
  viewAllLabel?: string;
  onViewAll?: () => void;
  /** Optional receipt/invoice callback rendered in detail view only when supplied. */
  onViewReceipt?: (transaction: AnimatedTransaction) => void;
  receiptLabel?: string;
  /** Accessible name for the transaction region. */
  ariaLabel?: string;
  /** Empty-state message. */
  emptyMessage?: string;
  className?: string;
}

const SPRING = {
  type: "spring" as const,
  stiffness: 350,
  damping: 30,
};

function formatMoney(
  amount: number | null | undefined,
  currency = "INR",
  direction?: TransactionDirection,
): { text: string; tone: TransactionDirection } {
  if (amount == null || !Number.isFinite(amount)) {
    return { text: "—", tone: "neutral" };
  }
  const locale = currency.toUpperCase() === "INR" ? "en-IN" : "en-US";
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency.toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Math.abs(amount));
  } catch {
    formatted = `${currency} ${Math.abs(amount).toFixed(2)}`;
  }

  if (amount < 0) return { text: `-${formatted}`, tone: "debit" };
  if (direction === "credit" && amount > 0) return { text: `+${formatted}`, tone: "credit" };
  if (direction === "debit" && amount > 0) return { text: `-${formatted}`, tone: "debit" };
  return { text: formatted, tone: direction ?? "neutral" };
}

function getStatusTone(status?: string): "success" | "pending" | "failed" | "neutral" {
  if (!status) return "neutral";
  const s = status.toLowerCase();
  if (["paid", "completed", "success", "successful", "refunded", "settled", "credited"].some((k) => s.includes(k))) {
    return "success";
  }
  if (["pending", "processing", "awaiting", "review"].some((k) => s.includes(k))) {
    return "pending";
  }
  if (["fail", "cancel", "reject", "declin", "error"].some((k) => s.includes(k))) {
    return "failed";
  }
  return "neutral";
}

export function AnimatedTransactionList({
  transactions,
  heading = "Recent transactions",
  viewAllLabel = "All transactions",
  onViewAll,
  onViewReceipt,
  receiptLabel = "View receipt",
  ariaLabel = "Transactions",
  emptyMessage = "No transactions found",
  className,
}: AnimatedTransactionListProps) {
  const scopeId = useId();
  const prefersReduced = useReducedMotion() ?? false;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const triggerRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const lastSelectedRef = useRef<string | null>(null);

  const selected =
    selectedId != null
      ? transactions.find((t) => t.id === selectedId) ?? null
      : null;

  // If the selected transaction vanishes after a refresh, safely return to the list view.
  useEffect(() => {
    if (selectedId != null && !transactions.some((t) => t.id === selectedId)) {
      setSelectedId(null);
      lastSelectedRef.current = null;
    }
  }, [transactions, selectedId]);

  const handleClose = () => {
    const restoreId = lastSelectedRef.current;
    setSelectedId(null);
    if (restoreId) {
      window.requestAnimationFrame(() => {
        triggerRefs.current.get(restoreId)?.focus({ preventScroll: true });
      });
    }
  };

  if (!transactions.length) {
    return (
      <div className={clsx("evui-root evui-tx-shell", className)} role="region" aria-label={ariaLabel}>
        <div className="evui-tx-inner">
          {heading && <h3 className="evui-tx-title-head">{heading}</h3>}
          <div className="evui-empty">{emptyMessage}</div>
        </div>
      </div>
    );
  }

  return (
    <LayoutGroup id={`evui-tx-${scopeId}`}>
      <div
        className={clsx("evui-root evui-tx-shell", className)}
        role="region"
        aria-label={ariaLabel}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          {!selected ? (
            <motion.div
              key="list"
              className="evui-tx-inner"
              initial={prefersReduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.14 }}
            >
              {heading && <h3 className="evui-tx-title-head">{heading}</h3>}

              {transactions.map((tx) => {
                const { text: amtText, tone: amtTone } = formatMoney(
                  tx.amount,
                  tx.currency,
                  tx.direction,
                );
                const statusTone = getStatusTone(tx.status);
                const iconEl =
                  tx.icon ??
                  (amtTone === "credit" ? (
                    <ArrowDownLeft size={16} strokeWidth={1.6} aria-hidden="true" />
                  ) : amtTone === "debit" ? (
                    <ArrowUpRight size={16} strokeWidth={1.6} aria-hidden="true" />
                  ) : (
                    <CreditCard size={16} strokeWidth={1.5} aria-hidden="true" />
                  ));

                const subParts = [tx.type, tx.paymentMethod, tx.date].filter(Boolean);

                return (
                  <motion.button
                    key={tx.id}
                    ref={(el) => {
                      triggerRefs.current.set(tx.id, el);
                    }}
                    type="button"
                    layoutId={prefersReduced ? undefined : `evui-tx-card-${scopeId}-${tx.id}`}
                    className="evui-tx-row"
                    aria-expanded={false}
                    aria-label={`${tx.title}, ${amtText}${tx.status ? `, ${tx.status}` : ""}. View details`}
                    onClick={() => {
                      lastSelectedRef.current = tx.id;
                      setSelectedId(tx.id);
                    }}
                    transition={prefersReduced ? { duration: 0 } : SPRING}
                  >
                    <div className="evui-tx-left">
                      <motion.span
                        layoutId={prefersReduced ? undefined : `evui-tx-icon-${scopeId}-${tx.id}`}
                        className={clsx(
                          "evui-tx-icon",
                          amtTone === "credit" && "is-credit",
                          amtTone === "debit" && "is-debit",
                        )}
                        transition={prefersReduced ? { duration: 0 } : SPRING}
                      >
                        {iconEl}
                      </motion.span>
                      <div className="evui-tx-copy">
                        <motion.p
                          layoutId={prefersReduced ? undefined : `evui-tx-name-${scopeId}-${tx.id}`}
                          className="evui-tx-name"
                          transition={prefersReduced ? { duration: 0 } : SPRING}
                        >
                          {tx.title}
                        </motion.p>
                        {subParts.length > 0 && (
                          <p className="evui-tx-meta">{subParts.join(" · ")}</p>
                        )}
                      </div>
                    </div>

                    <div className="evui-tx-right">
                      <motion.p
                        layoutId={prefersReduced ? undefined : `evui-tx-amt-${scopeId}-${tx.id}`}
                        className={clsx(
                          "evui-tx-amount",
                          statusTone === "failed"
                            ? "is-failed"
                            : amtTone === "credit"
                              ? "is-credit"
                              : amtTone === "debit"
                                ? "is-debit"
                                : undefined,
                        )}
                        transition={prefersReduced ? { duration: 0 } : SPRING}
                      >
                        {amtText}
                      </motion.p>
                      {tx.status && (
                        <span className={clsx("evui-tx-status", `is-${statusTone}`)}>
                          {tx.status}
                        </span>
                      )}
                    </div>
                  </motion.button>
                );
              })}

              {typeof onViewAll === "function" && (
                <button
                  type="button"
                  className="evui-tx-all-btn"
                  onClick={onViewAll}
                >
                  <span>{viewAllLabel}</span>
                  <ArrowRight size={15} strokeWidth={1.6} aria-hidden="true" />
                </button>
              )}
            </motion.div>
          ) : (
            (() => {
              const { text: amtText, tone: amtTone } = formatMoney(
                selected.amount,
                selected.currency,
                selected.direction,
              );
              const statusTone = getStatusTone(selected.status);
              const iconEl =
                selected.icon ??
                (amtTone === "credit" ? (
                  <ArrowDownLeft size={16} strokeWidth={1.6} aria-hidden="true" />
                ) : amtTone === "debit" ? (
                  <ArrowUpRight size={16} strokeWidth={1.6} aria-hidden="true" />
                ) : (
                  <CreditCard size={16} strokeWidth={1.5} aria-hidden="true" />
                ));

              return (
                <motion.div
                  key={`detail-${selected.id}`}
                  className="evui-tx-detail"
                  initial={prefersReduced ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: prefersReduced ? 0 : 0.16 }}
                >
                  <div className="evui-tx-detail-head">
                    <motion.div
                      layoutId={prefersReduced ? undefined : `evui-tx-card-${scopeId}-${selected.id}`}
                      className="evui-tx-left"
                      transition={prefersReduced ? { duration: 0 } : SPRING}
                    >
                      <motion.span
                        layoutId={prefersReduced ? undefined : `evui-tx-icon-${scopeId}-${selected.id}`}
                        className={clsx(
                          "evui-tx-icon",
                          amtTone === "credit" && "is-credit",
                          amtTone === "debit" && "is-debit",
                        )}
                        transition={prefersReduced ? { duration: 0 } : SPRING}
                      >
                        {iconEl}
                      </motion.span>
                      <div className="evui-tx-copy">
                        <motion.p
                          layoutId={prefersReduced ? undefined : `evui-tx-name-${scopeId}-${selected.id}`}
                          className="evui-tx-name"
                          transition={prefersReduced ? { duration: 0 } : SPRING}
                        >
                          {selected.title}
                        </motion.p>
                        <p className="evui-tx-meta">{selected.type}</p>
                      </div>
                    </motion.div>

                    <button
                      type="button"
                      className="evui-tx-close"
                      aria-label="Close transaction details"
                      onClick={handleClose}
                    >
                      <X size={16} strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  </div>

                  <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
                    <motion.p
                      layoutId={prefersReduced ? undefined : `evui-tx-amt-${scopeId}-${selected.id}`}
                      className={clsx(
                        "evui-tx-amount",
                        statusTone === "failed"
                          ? "is-failed"
                          : amtTone === "credit"
                            ? "is-credit"
                            : amtTone === "debit"
                              ? "is-debit"
                              : undefined,
                      )}
                      style={{ fontSize: 22 }}
                      transition={prefersReduced ? { duration: 0 } : SPRING}
                    >
                      {amtText}
                    </motion.p>
                    {selected.status && (
                      <span className={clsx("evui-tx-status", `is-${statusTone}`)}>
                        {selected.status}
                      </span>
                    )}
                  </div>

                  <div className="evui-tx-kv-list">
                    <div className="evui-tx-kv">
                      <span>Transaction ID</span>
                      <b>{selected.id}</b>
                    </div>
                    {selected.referenceId && (
                      <div className="evui-tx-kv">
                        <span>Reference</span>
                        <b>{selected.referenceId}</b>
                      </div>
                    )}
                    {selected.paymentMethod && (
                      <div className="evui-tx-kv">
                        <span>Payment method</span>
                        <b>
                          {[
                            selected.cardBrand,
                            selected.paymentMethod,
                            selected.maskedInfo,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </b>
                      </div>
                    )}
                    {(selected.date || selected.time) && (
                      <div className="evui-tx-kv">
                        <span>Date</span>
                        <b>{[selected.date, selected.time].filter(Boolean).join(" · ")}</b>
                      </div>
                    )}
                  </div>

                  <div className="evui-tx-detail-actions">
                    {typeof onViewReceipt === "function" && (
                      <button
                        type="button"
                        className="evui-tx-action-btn is-primary"
                        onClick={() => onViewReceipt(selected)}
                      >
                        <ReceiptText size={14} strokeWidth={1.6} aria-hidden="true" />
                        <span>{receiptLabel}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="evui-tx-action-btn"
                      onClick={handleClose}
                    >
                      Back to list
                    </button>
                  </div>
                </motion.div>
              );
            })()
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
