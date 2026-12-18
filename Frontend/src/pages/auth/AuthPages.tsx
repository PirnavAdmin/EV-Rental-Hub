import { registerCustomer } from "../../services/adminApi";
import { registerDeliveryPerson } from "../../services/deliveryApi";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Bike, KeyRound, Loader2, LockKeyhole, Mail, MapPin, Phone,
  ShieldCheck, Smartphone, Truck, User, Users, Zap,
} from "lucide-react";
import { DEMO_OTP, useApp } from "../../context/AppContext";
import type { Role } from "../../data/seed";
import { DemoNotice, Logo, Modal, ThemeToggle } from "../../components/ui";

const demoAccounts: { role: Role; label: string; phone: string; password?: string; name: string }[] = [
  { role: "admin", label: "Administrator", phone: "9876543212", password: "admin123", name: "ramana" },
];

const roleOptions: { role: Role; label: string; desc: string; icon: React.ElementType }[] = [
  { role: "customer", label: "Customer", desc: "Rent & ride", icon: User },
  { role: "delivery", label: "Delivery", desc: "Field tasks", icon: Truck },
  { role: "admin", label: "Admin", desc: "Fleet control", icon: ShieldCheck },
];

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand">
        <Link to="/"><Logo invert /></Link>
        <div className="auth-brand-inner">
          <span className="hero-eyebrow"><i /> Hyderabad's electric mobility network</span>
          <h1>Your city.<br />Your ride.<br /><span>Your terms.</span></h1>
          <p>Sign in to manage rentals, battery swaps, payments and deliveries from one premium rider workspace.</p>
          <div className="auth-image">
            <img src="/images/hero-bike.jpg" alt="Premium electric rental bike" />
            <div className="auth-image-note"><Zap size={13} /> 16 bikes · 7 hubs · one clean ride</div>
          </div>
          <div className="grid-3" style={{ marginTop: 16, gap: 10 }}>
            {[{ icon: ShieldCheck, title: "KYC protected", text: "Simulated and local" }, { icon: Bike, title: "Always charged", text: "Verified batteries" }, { icon: Users, title: "Rider support", text: "7 AM – 10 PM" }].map((x) => (
              <div key={x.title} style={{ border: "1px solid rgba(255,255,255,.12)", borderRadius: 9, padding: 9 }}>
                <x.icon size={15} style={{ color: "#facc15" }} />
                <strong style={{ display: "block", fontSize: 9.5, marginTop: 5 }}>{x.title}</strong>
                <small style={{ fontSize: 8.5, color: "#8b8b95" }}>{x.text}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="auth-brand-foot">
          <span>© {new Date().getFullYear()} EV Rental Hub · Demonstration build</span>
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><ShieldCheck size={11} /> No real transactions</span>
        </div>
      </aside>
      <main className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="between" style={{ marginBottom: 18 }}>
            <div className="auth-mobile-brand"><Link to="/"><Logo /></Link></div>
            <div className="row" style={{ marginLeft: "auto" }}>
              <Link to="/" className="btn btn-ghost btn-sm"><ArrowLeft size={13} /> Home</Link>
              <ThemeToggle />
            </div>
          </div>
          {children}
          <p className="auth-login-footer">Protected demonstration area · Role-based access is enforced on the frontend. Do not use real personal data.</p>
        </div>
      </main>
    </div>
  );
}

function OtpInputs({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="otp-boxes">
      {value.map((d, i) => (
        <input key={i} id={`auth-otp-${i}`} maxLength={1} inputMode="numeric" value={d} aria-label={`OTP digit ${i + 1}`}
          onChange={(e) => {
            const clean = e.target.value.replace(/\D/g, "").slice(-1);
            const next = [...value]; next[i] = clean; onChange(next);
            if (clean && i < value.length - 1) (document.getElementById(`auth-otp-${i + 1}`) as HTMLInputElement)?.focus();
          }}
          onKeyDown={(e) => { if (e.key === "Backspace" && !value[i] && i > 0) (document.getElementById(`auth-otp-${i - 1}`) as HTMLInputElement)?.focus(); }}
        />
      ))}
    </div>
  );
}

const pathForRole: Record<Role, string> = { customer: "/customer", delivery: "/delivery", admin: "/admin" };

export function DeliveryRegisterPage() {
  return (
    <AuthShell>
      <div className="auth-form-head">
        <div className="eyebrow">Delivery partner</div>
        <h2>Create your account</h2>
      </div>
      <DeliveryForm register />
      <div className="auth-switch">Already registered? <Link to="/login" state={{ role: "delivery" }}>Sign in</Link></div>
    </AuthShell>
  );
}

function DeliveryForm({ register = false, onBusy }: { register?: boolean; onBusy?: (busy: boolean) => void }) {
  const { loginWithBackend, toast } = useApp();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [forgot, setForgot] = useState(false);
  const submitting = useRef(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting.current) return;
    const fields = new FormData(e.currentTarget);
    const value = (key: string) => String(fields.get(key) ?? "");
    const identity = value("identity").trim();
    const password = value("password");
    const phone = value("phone").trim();
    const name = value("name").trim();
    const mobile = /^\d{10,15}$/;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identity) && (register || !mobile.test(identity))) {
      setError(register ? "Enter a valid email address." : "Enter a valid email address or 10–15 digit mobile number.");
      return;
    }
    if (register && (!name || !mobile.test(phone))) {
      setError("Enter your full name and a 10–15 digit mobile number.");
      return;
    }
    if (!password.trim()) { setError("Enter your password."); return; }
    submitting.current = true;
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      if (register) {
        await registerDeliveryPerson({ name, email: identity, phone, password });
        toast("success", "Account created", "Sign in with your email or mobile number.");
        navigate("/login", { replace: true, state: { role: "delivery" } });
      } else {
        const result = await loginWithBackend("delivery", identity, password);
        if (!result.ok) { setError(result.error || "Unable to sign in."); return; }
        navigate("/delivery", { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete the request.");
    } finally {
      submitting.current = false;
      setBusy(false);
      onBusy?.(false);
    }
  }

  return (
    <div className="auth-form">
      <form onSubmit={submit} aria-busy={busy}>
        {register && <label className="field"><span className="field-label">Full name</span>
          <div className="input-icon"><User size={15} /><input name="name" required maxLength={100} autoComplete="name" /></div>
        </label>}
        <label className="field"><span className="field-label">{register ? "Email" : "Email or Mobile Number"}</span>
          <div className="input-icon"><Mail size={15} /><input name="identity" type={register ? "email" : "text"} required maxLength={150} autoComplete={register ? "email" : "username"} autoCapitalize="none" /></div>
        </label>
        {register && <label className="field"><span className="field-label">Mobile number</span>
          <div className="input-icon"><Phone size={15} /><input name="phone" inputMode="tel" required maxLength={15} autoComplete="tel" /></div>
        </label>}
        <label className="field"><span className="field-label">Password</span>
          <div className="input-icon"><KeyRound size={15} /><input name="password" type={visible ? "text" : "password"} required
            minLength={register ? 6 : undefined} maxLength={register ? 100 : undefined} autoComplete={register ? "new-password" : "current-password"} /></div>
        </label>
        <div className="auth-row">
          <button type="button" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"} password</button>
          {!register && <button type="button" onClick={() => setForgot(true)}>Forgot password?</button>}
        </div>
        {error && <div className="form-error boxed" role="alert" style={{ marginBottom: 10 }}>{error}</div>}
        <button type="submit" disabled={busy} className="btn btn-primary btn-block">
          {busy ? <><Loader2 size={15} className="spin" /> {register ? "Creating account…" : "Signing in…"}</> :
            <>{register ? "Create Account" : "Login"} <ArrowRight size={15} /></>}
        </button>
      </form>
      {!register && !busy && <div className="auth-switch">New delivery partner? <Link to="/register/delivery">Create Account</Link></div>}
      <Modal open={forgot} onClose={() => setForgot(false)} title="Reset access" size="sm" icon={LockKeyhole}>
        <p className="modal-message">Contact your delivery administrator to reset your password. Self-service reset is unavailable.</p>
      </Modal>
    </div>
  );
}

export function LoginPage() {
  const { loginWithBackend, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as { role?: Role; from?: string };
  const [role, setRole] = useState<Role>(state.role || "customer");
  const [step, setStep] = useState<"details" | "otp">("details");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotPhone, setForgotPhone] = useState("");
  const timer = useRef<number | null>(null);
  useEffect(() => () => { if (timer.current) window.clearTimeout(timer.current); }, []);

  const chooseRole = (r: Role) => {
    if (role !== r) setPassword("");
    if (r === "delivery" && timer.current) { window.clearTimeout(timer.current); setSending(false); setVerifying(false); }
    setRole(r); setStep("details"); setError(""); setOtp(["", "", "", "", "", ""]);
  };

  const sendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const clean = phone.replace(/\D/g, "").replace(/^91/, "");
    if (clean.length !== 10) { setError("Enter a valid 10-digit Indian mobile number."); return; }
    if (role === "admin" && password.length < 6) { setError("Admin password must be at least 6 characters."); return; }
    setSending(true);
    timer.current = window.setTimeout(() => {
      setSending(false);
      setStep("otp");
      toast("info", "OTP simulated", `Demo verification code is ${DEMO_OTP}. No SMS was sent.`);
    }, 650);
  };

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.join("").length !== 6) { setError("Enter the complete 6-digit OTP."); return; }
    if (otp.join("") !== DEMO_OTP) { setError(`Incorrect OTP. Use the demo code ${DEMO_OTP}.`); return; }
    setVerifying(true);
    timer.current = window.setTimeout(async () => {
      const res = await loginWithBackend(role, phone, password, name);
      setVerifying(false);
      if (!res.ok) { setError(res.error || "Unable to sign in."); setStep("details"); return; }
      toast("success", "Welcome back", "You're signed in to EV Rental Hub.");
      const destination = role === "customer" && state.from ? state.from : pathForRole[role];
      navigate(destination, { replace: true });
    }, 500);
  };

  const quickFill = (account: typeof demoAccounts[number]) => {
    setRole(account.role); setName(account.name); setPhone(account.phone); setPassword(account.password || ""); setStep("details"); setError("");
    toast("info", "Demo account loaded", `${account.label} · OTP ${DEMO_OTP}${account.password ? ` · Password ${account.password}` : ""}`);
  };

  return (
    <AuthShell>
      <div className="auth-form-head">
        <div className="eyebrow">Welcome back</div>
        <h2>Sign in to your workspace</h2>
        <p>{role === "customer" ? "Sign in with your registered email address and password." : role === "delivery" ? "Sign in with your registered email or mobile number." : "Choose your role. Login, OTP and account checks are simulated for this prototype."}</p>
      </div>
      <div className="role-cards" role="tablist" aria-label="Select account role">
        {roleOptions.map((r) => (
          <button key={r.role} disabled={sending} className={`role-card ${role === r.role ? "active" : ""}`} onClick={() => chooseRole(r.role)} role="tab" aria-selected={role === r.role}>
            <r.icon size={17} /><b>{r.label}</b><small>{r.desc}</small>
          </button>
        ))}
      </div>
      {role === "delivery" ? <DeliveryForm onBusy={setSending} /> : role === "customer" ? <CustomerAuthForm onBusy={setSending} /> : <>
      <div className="auth-form">
        {step === "details" ? (
          <form onSubmit={sendOtp}>
            <div className="role-note"><ShieldCheck size={13} /><span>You're signing in as a <b>{roleOptions.find((r) => r.role === role)?.label.toLowerCase()}</b>. Redirects to <b>/{role}</b> after verification.</span></div>
            <label className="field"><span className="field-label">Full name</span>
              <div className="input-icon"><User size={15} /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" required autoComplete="name" /></div>
            </label>
            <label className="field"><span className="field-label">Phone number</span>
              <div className="input-icon"><Phone size={15} /><input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, "").slice(0, 12))} placeholder="10-digit mobile number" inputMode="tel" required autoComplete="tel" /></div>
              <span className="field-hint">Indian mobile number · OTP is simulated</span>
            </label>
            {role === "admin" && (
              <label className="field"><span className="field-label">Admin password</span>
                <div className="input-icon"><KeyRound size={15} /><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Demo password: admin123" required autoComplete="current-password" /></div>
              </label>
            )}
            <div className="auth-row"><span>Demo OTP: <b>{DEMO_OTP}</b></span><button type="button" onClick={() => setForgotOpen(true)}>Forgot password?</button></div>
            {error && <div className="form-error boxed" style={{ marginBottom: 10 }}>{error}</div>}
            <button type="submit" className="btn btn-primary btn-block" disabled={sending}>{sending ? <><Loader2 size={15} className="spin" /> Sending demo OTP…</> : <>Send OTP <ArrowRight size={15} /></>}</button>
            <div className="auth-demo">
              <b>Demo credentials</b> — tap to fill. <div style={{ marginTop: 4 }}>{demoAccounts.map((a) => <button type="button" key={a.role} onClick={() => quickFill(a)}>{a.label}</button>)}</div>
            </div>
          </form>
        ) : (
          <div className="auth-otp-stage">
            <div className="role-note green" style={{ background: "var(--green-soft)", color: "var(--green-dark)" }}><Smartphone size={13} /><span>OTP sent to <b>+91 {phone}</b> · <button className="link-btn" style={{ fontSize: 9.5, padding: 0 }} onClick={() => { setStep("details"); setError(""); }}>change</button></span></div>
            <form onSubmit={verify}>
              <OtpInputs value={otp} onChange={setOtp} />
              <div className="auth-otp-note"><ShieldCheck size={13} /> Demo code <b>{DEMO_OTP}</b> · no SMS was sent</div>
              {error && <div className="form-error boxed" style={{ marginBottom: 10 }}>{error}</div>}
              <button type="submit" className="btn btn-primary btn-block" disabled={verifying}>{verifying ? <><Loader2 size={15} className="spin" /> Verifying…</> : <>Verify & continue <ArrowRight size={15} /></>}</button>
              <button type="button" className="btn btn-ghost btn-block" style={{ marginTop: 7 }} onClick={() => toast("info", "OTP re-sent", `Use demo code ${DEMO_OTP}.`)}>Resend OTP</button>
            </form>
          </div>
        )}
        <div className="auth-switch">New to EV Rental Hub? <Link to="/register">Create a customer account</Link></div>
      </div>
      <div style={{ marginTop: 13 }}><DemoNotice compact /></div>
      <Modal open={forgotOpen} onClose={() => setForgotOpen(false)} title="Reset access" subtitle="Account recovery is simulated in this prototype" size="sm" icon={LockKeyhole}
        footer={<><button className="btn btn-ghost" onClick={() => setForgotOpen(false)}>Cancel</button><button className="btn btn-primary" onClick={() => { if (forgotPhone.length < 10) { toast("error", "Enter a valid number", "Use a 10-digit demo phone number."); return; } toast("success", "Recovery link simulated", `A reset link would be sent to +91 ${forgotPhone}. No SMS was sent.`); setForgotOpen(false); }}>Send reset link</button></>}>
        <p className="modal-message">Enter the phone number linked to your account. In production this would trigger a verified recovery link.</p>
        <label className="field" style={{ marginTop: 12 }}><span className="field-label">Registered phone number</span>
          <div className="input-icon"><Phone size={15} /><input value={forgotPhone} onChange={(e) => setForgotPhone(e.target.value.replace(/\D/g, "").slice(0, 10))} placeholder="98490 00000" /></div>
        </label>
        <div className="demo-hint"><ShieldCheck size={13} /> No OTP, SMS or reset email is actually sent.</div>
      </Modal>
      </>}
    </AuthShell>
  );
}

function CustomerAuthForm({ register = false, onBusy }: {
  register?: boolean;
  onBusy?: (value: boolean) => void;
}) {
  const { loginWithBackend, toast } = useApp();
  const navigate = useNavigate();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const read = (key: string) => String(fields.get(key) ?? "");
    const name = read("name").trim();
    const email = read("email").trim();
    const phone = read("phone").trim();
    const area = read("area").trim();
    const password = read("password");
    if (register && (name.length < 2 || name.length > 100)) return setError("Enter a full name of 2 to 100 characters.");
    if (!email || email.length > 150 || !/^\S+@\S+$/.test(email) || !form.querySelector<HTMLInputElement>('[name="email"]')?.validity.valid)
      return setError("Enter a valid email address of up to 150 characters.");
    if (register && !/^(?:\+91)?[6-9]\d{9}$/.test(phone))
      return setError("Enter a 10-digit Indian mobile number starting with 6 to 9, optionally prefixed with +91.");
    if (!password.trim() || password.length < 6 || (register && password.length > 100))
      return setError(register ? "Password must contain 6 to 100 characters." : "Enter your password of at least 6 characters.");
    if (register && password !== read("confirmPassword")) return setError("Passwords do not match.");
    if (register && area.length > 80) return setError("Area must be 80 characters or fewer.");
    if (register && !fields.has("terms")) return setError("Please accept the rental terms.");

    const controller = new AbortController();
    pending.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 20000);
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      if (register) {
        const result = await registerCustomer({ name, email, phone, password, area }, controller.signal);
        controller.signal.throwIfAborted();
        form.reset();
        toast("success", "Account created", result.message);
        navigate("/login", { replace: true, state: { role: "customer" } });
      } else {
        const result = await loginWithBackend("customer", email, password, undefined, controller.signal);
        controller.signal.throwIfAborted();
        if (!result.ok) throw new Error(result.error || "Unable to sign in.");
        form.reset();
        toast("success", "Welcome back", result.message);
        navigate("/customer", { replace: true });
      }
    } catch (err) {
      if (pending.current !== controller) return;
      setError(controller.signal.aborted
        ? register ? "Registration timed out. Try signing in before submitting again." : "Sign-in timed out. Please try again."
        : err instanceof TypeError ? "Could not reach the server. Check your connection or API tunnel."
        : err instanceof Error ? err.message : "Unable to complete your request.");
    } finally {
      window.clearTimeout(timeout);
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
        onBusy?.(false);
      }
    }
  }

  return <div className="auth-form">
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {register && <div className="register-grid">
          <label className="field"><span className="field-label">Full name <i>*</i></span>
            <div className="input-icon"><User size={15} /><input name="name" placeholder="Your name" required minLength={2} maxLength={100} autoComplete="name" /></div>
          </label>
          <label className="field"><span className="field-label">Mobile number <i>*</i></span>
            <div className="input-icon"><Phone size={15} /><input name="phone" type="tel" placeholder="10-digit number" required autoComplete="tel" /></div>
          </label>
        </div>}
        <label className="field"><span className="field-label">Email address <i>*</i></span>
          <div className="input-icon"><Mail size={15} /><input name="email" type="email" placeholder="you@example.in" required maxLength={150} autoComplete={register ? "email" : "username"} autoCapitalize="none" /></div>
        </label>
        {register && <label className="field"><span className="field-label">Nearest area (optional)</span>
          <div className="input-icon"><MapPin size={15} /><input name="area" list="customer-areas" maxLength={80} placeholder="Choose or enter your area" autoComplete="address-level3" /></div>
          <datalist id="customer-areas">{["Madhapur", "Hitech City", "Gachibowli", "Jubilee Hills", "Banjara Hills", "Kukatpally", "Secunderabad", "Financial District"].map(a => <option key={a} value={a} />)}</datalist>
        </label>}
        <label className="field"><span className="field-label">Password <i>*</i></span>
          <div className="input-icon"><KeyRound size={15} /><input name="password" type={visible ? "text" : "password"} required minLength={6}
            maxLength={register ? 100 : undefined} placeholder={register ? "6 to 100 characters" : "Your password"} autoComplete={register ? "new-password" : "current-password"} /></div>
        </label>
        {register && <label className="field"><span className="field-label">Confirm password <i>*</i></span>
          <div className="input-icon"><KeyRound size={15} /><input name="confirmPassword" type={visible ? "text" : "password"} required maxLength={100} placeholder="Repeat your password" autoComplete="new-password" /></div>
        </label>}
        <div className="auth-row"><button type="button" aria-pressed={visible} onClick={() => setVisible(v => !v)}>{visible ? "Hide" : "Show"} password</button>
          {!register && <button type="button" onClick={() => toast("info", "Forgot password?", "Self-service password reset is unavailable. Contact customer support.")}>Forgot password?</button>}
        </div>
        {register && <label className="consent-row"><input name="terms" type="checkbox" required /><span>I agree to the rental terms.</span></label>}
        {error && <div role="alert" className="form-error boxed" style={{ overflowWrap: "anywhere", marginBottom: 10 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <><Loader2 size={15} className="spin" /> {register ? "Creating account..." : "Signing in..."}</>
            : <>{register ? "Create Account" : "Sign in"} <ArrowRight size={15} /></>}
        </button>
      </fieldset>
    </form>
    <div className="auth-switch">{register ? <>Already have an account? <Link to="/login">Sign in</Link></>
      : <>New to EV Rental Hub? <Link to="/register">Create a customer account</Link></>}</div>
  </div>;
}

export function RegisterPage() {
  return <AuthShell>
    <div className="auth-form-head">
      <div className="eyebrow">Join the network</div>
      <h2>Create your rider account</h2>
      <p>One account for rentals, swaps, payments and support.</p>
    </div>
    <CustomerAuthForm register />
  </AuthShell>;
}
