/// <reference types="vite/client" />
import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, Phone, ShieldCheck, Smartphone } from "lucide-react";
import { useApp } from "../../context/AppContext";
import { Modal } from "../../components/ui";

const demoCode = import.meta.env.DEV ? "123456" : "";
const resendSeconds = 30;

export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [visible, setVisible] = useState(false);
  const label = props.name === "confirmPassword" ? "confirmation password" : "password";
  return <div className="input-icon auth-password">
    <KeyRound size={15}/>
    <input {...props} type={visible ? "text" : "password"}/>
    <button type="button" className="icon-btn" aria-label={(visible ? "Hide " : "Show ") + label}
      aria-pressed={visible} onMouseDown={event => event.preventDefault()} onClick={() => setVisible(v => !v)}>
      {visible ? <EyeOff size={16}/> : <Eye size={16}/>}
    </button>
  </div>;
}

export function ConfirmPasswordInput({ error }: { error?: string }) {
  return <label className="field"><span className="field-label">Confirm password <i>*</i></span>
    <PasswordInput name="confirmPassword" aria-invalid={!!error} aria-describedby={error ? "confirm-error" : undefined} required maxLength={100} placeholder="Repeat your password" autoComplete="new-password"/>
    {error && <span id="confirm-error" className="form-error" role="alert">{error}</span>}
  </label>;
}

function OTPVerificationModal({ destination, email, finish }: { destination: string; email: boolean; finish: (verified: boolean) => void }) {
  const { toast } = useApp();
  const [digits, setDigits] = useState<string[]>(() => Array(demoCode.length).fill(""));
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(resendSeconds);
  const [checking, setChecking] = useState(false);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    inputs.current[0]?.focus();
    return () => window.clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!seconds) return;
    const tick = window.setTimeout(() => setSeconds(s => s - 1), 1000);
    return () => window.clearTimeout(tick);
  }, [seconds]);

  function enter(index: number, raw: string) {
    const code = raw.replace(/\D/g, "");
    if (raw && !code) return;
    const start = code.length >= digits.length ? 0 : index;
    const next = [...digits];
    if (!code) next[start] = "";
    else for (let i = 0; i < code.length && start + i < next.length; i++) next[start + i] = code[i];
    setDigits(next);
    setError("");
    inputs.current[Math.min(start + code.length, next.length - 1)]?.focus();
  }

  function verify(event: React.FormEvent) {
    event.preventDefault();
    event.stopPropagation();
    if (!import.meta.env.DEV || timer.current !== undefined) return;
    if (digits.some(d => !d)) {
      setError("Enter all " + digits.length + " digits.");
      inputs.current[digits.indexOf("")]?.focus();
      return;
    }
    setChecking(true);
    timer.current = window.setTimeout(() => {
      timer.current = undefined;
      setChecking(false);
      if (digits.join("") !== demoCode) {
        setError("Incorrect demo OTP. Please try again.");
        setDigits(Array(demoCode.length).fill(""));
        window.requestAnimationFrame(() => inputs.current[0]?.focus());
        return;
      }
      toast("success", "Demo OTP verified");
      finish(true);
    }, 300);
  }

  return <Modal open onClose={() => finish(false)} title={email ? "Verify email OTP" : "Verify OTP"} icon={email ? Mail : Smartphone} size="sm"
    subtitle={email ? "Demo sign-in for " + destination : destination ? "Demo mobile verification ending in " + destination.slice(-4) : "Demo sign-in verification"}>
    <form className="auth-otp-stage" onSubmit={verify} aria-busy={checking}>
      <div className="otp-boxes" role="group" aria-label="Verification code">
        {digits.map((digit, i) => <input key={i} ref={el => { inputs.current[i] = el; }}
          aria-label={"OTP digit " + (i + 1)} inputMode="numeric" autoComplete="off" disabled={checking}
          value={digit} onFocus={e => e.currentTarget.select()} onChange={e => enter(i, e.target.value)}
          onPaste={e => { e.preventDefault(); enter(i, e.clipboardData.getData("text")); }}
          onKeyDown={e => {
            if (e.key === "Backspace" && !digit && i > 0) { e.preventDefault(); enter(i - 1, ""); }
            if (e.key === "ArrowLeft") inputs.current[i - 1]?.focus();
            if (e.key === "ArrowRight") inputs.current[i + 1]?.focus();
          }}/>)}
      </div>
      <div className="auth-otp-note"><ShieldCheck size={13}/> Demo Mode: Use OTP {demoCode} for verification. No {email ? "email" : "SMS"} is sent.</div>
      {error && <p role="alert" className="form-error boxed">{error}</p>}
      <button type="submit" className="btn btn-primary btn-block" disabled={checking}>
        {checking ? <><Loader2 className="spin" size={15}/> Verifying...</> : "Verify OTP"}
      </button>
      <button type="button" className="btn btn-ghost btn-block" disabled={checking || seconds > 0} onClick={() => {
        setSeconds(resendSeconds);
        setDigits(Array(demoCode.length).fill(""));
        setError("");
        inputs.current[0]?.focus();
        toast("info", "Demo OTP refreshed", email ? "No email was sent." : "No SMS was sent.");
      }}>Resend OTP{seconds ? " (" + seconds + "s)" : ""}</button>
    </form>
  </Modal>;
}

// This local demonstration cannot grant a session or change a password.
export function useDemoVerification(channel: "mobile" | "email" = "mobile") {
  const [destination, setDestination] = useState<string | null>(null);
  const pending = useRef<((ok: boolean) => void) | null>(null);
  useEffect(() => () => {
    pending.current?.(false);
    pending.current = null;
  }, []);
  function request(value = "") {
    if (!import.meta.env.DEV) return Promise.resolve(true);
    if (pending.current) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      pending.current = resolve;
      setDestination(value);
    });
  }
  function finish(verified: boolean) {
    pending.current?.(verified);
    pending.current = null;
    setDestination(null);
  }
  const modal = import.meta.env.DEV && destination !== null && <OTPVerificationModal destination={destination} email={channel === "email"} finish={finish}/>;
  return { request, modal };
}

export function ResetAccessButton({ children = "Forgot password?", className, delivery = false, customer = false }: {
  children?: ReactNode; className?: string; delivery?: boolean; customer?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const verification = useDemoVerification();
  const { toast } = useApp();
  const message = "Self-service password reset is unavailable. Contact " +
    (delivery ? "your delivery administrator." : "support.");
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{children}</button>
    <Modal open={open} onClose={() => setOpen(false)} title="Reset access" size="sm" icon={LockKeyhole}>
      <p className="modal-message">{message}</p>
      {delivery && !customer && import.meta.env.DEV && <form onSubmit={async e => {
        e.preventDefault();
        e.stopPropagation();
        const phone = String(new FormData(e.currentTarget).get("phone") ?? "");
        setOpen(false);
        if (await verification.request(phone)) toast("info", "Recovery demo complete", "No password was changed. " + message);
      }}>
        <label className="field"><span className="field-label">Registered mobile number</span>
          <div className="input-icon"><Phone size={15}/><input name="phone" type="tel" required autoComplete="tel"
            pattern={delivery ? "[0-9]{10,15}" : "(?:\\+91)?[6-9][0-9]{9}"} placeholder="Mobile number"/></div>
        </label>
        <button className="btn btn-primary btn-block" type="submit">Try demo verification</button>
      </form>}
    </Modal>
    {verification.modal}
  </>;
}
