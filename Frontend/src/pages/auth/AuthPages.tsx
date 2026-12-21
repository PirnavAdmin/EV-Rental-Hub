import { PasswordInput, ConfirmPasswordInput, ResetAccessButton, useDemoVerification } from "./AuthControls";
import { registerCustomer } from "../../services/adminApi";
import { registerDeliveryPerson } from "../../services/deliveryApi";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Bike, Loader2, Mail, MapPin, Phone,
  ShieldCheck, Truck, User, Users, Zap,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import type { Role } from "../../data/seed";
import { DemoNotice, Logo, ThemeToggle } from "../../components/ui";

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
  const verification = useDemoVerification();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
    if (register && password !== value("confirmPassword")) return setError("Passwords do not match.");
    submitting.current = true;
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      if (import.meta.env.DEV && !await verification.request(register ? phone : mobile.test(identity) ? identity : "")) return;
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
          <PasswordInput name="password" required
            minLength={register ? 6 : undefined} maxLength={register ? 100 : undefined} autoComplete={register ? "new-password" : "current-password"} />
        </label>
        {register ? <ConfirmPasswordInput/> : <div className="auth-row"><ResetAccessButton delivery/></div>}
        {error && <div className="form-error boxed" role="alert" style={{ marginBottom: 10 }}>{error}</div>}
        <button type="submit" disabled={busy} className="btn btn-primary btn-block">
          {busy ? <><Loader2 size={15} className="spin" /> {register ? "Creating account…" : "Signing in…"}</> :
            <>{register ? "Create Account" : "Login"} <ArrowRight size={15} /></>}
        </button>
      </form>
      {!register && !busy && <div className="auth-switch">New delivery partner? <Link to="/register/delivery">Create Account</Link></div>}
      {verification.modal}
    </div>
  );
}

export function LoginPage() {
  const { loginWithBackend, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as { role?: Role; from?: string };
  const [role, setRole] = useState<Role>(state.role || "customer");
  const [sending, setSending] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const verification = useDemoVerification();
  const submitting = useRef(false);

  function chooseRole(next: Role) {
    if (role !== next) {
      setPassword("");
      setName("");
      setPhone("");
      setError("");
      setRole(next);
    }
  }

  async function submitAdmin(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current || role !== "admin") return;
    const clean = phone.replace(/\s/g, "");
    if (!/^(?:91)?\d{10}$/.test(clean)) return setError("Enter a valid 10-digit Indian mobile number.");
    if (password.length < 6) return setError("Admin password must be at least 6 characters.");
    submitting.current = true;
    setError("");
    setSending(true);
    try {
      if (import.meta.env.DEV && !await verification.request(clean)) return;
      const result = await loginWithBackend("admin", clean, password, name);
      if (!result.ok) return setError(result.error || "Unable to sign in.");
      toast("success", "Welcome back", "You're signed in to EV Rental Hub.");
      navigate("/admin", { replace: true });
    } finally {
      submitting.current = false;
      setSending(false);
    }
  }

  return (
    <AuthShell>
      <div className="auth-form-head">
        <div className="eyebrow">Welcome back</div>
        <h2>Sign in to your workspace</h2>
        <p>{role === "customer" ? "Sign in with your registered email address and password." : role === "delivery" ? "Sign in with your registered email or mobile number." : "Sign in with your administrator account."}</p>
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
          <form onSubmit={submitAdmin} aria-busy={sending}>
            <div className="role-note"><ShieldCheck size={13} /><span>You're signing in as a <b>{roleOptions.find((r) => r.role === role)?.label.toLowerCase()}</b>. Redirects to <b>/{role}</b> after verification.</span></div>
            <label className="field"><span className="field-label">Full name</span>
              <div className="input-icon"><User size={15} /><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" required autoComplete="name" /></div>
            </label>
            <label className="field"><span className="field-label">Phone number</span>
              <div className="input-icon"><Phone size={15} /><input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d\s]/g, "").slice(0, 12))} placeholder="10-digit mobile number" inputMode="tel" required autoComplete="tel" /></div>
              <span className="field-hint">Indian mobile number</span>
            </label>
            <label className="field"><span className="field-label">Admin password</span>
              <PasswordInput name="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="Your password" required autoComplete="current-password"/>
            </label>
            <div className="auth-row"><ResetAccessButton/></div>
            {error && <div role="alert" className="form-error boxed" style={{ marginBottom: 10 }}>{error}</div>}
            <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
              {sending ? <><Loader2 size={15} className="spin"/> Signing in...</> : <>{import.meta.env.DEV ? "Send OTP" : "Sign in"} <ArrowRight size={15}/></>}
            </button>
            {import.meta.env.DEV && <div className="auth-demo">
              <b>Demo credentials</b> <button type="button" disabled={sending} onClick={() => {
                setName("ramana"); setPhone("9876543212"); setPassword("admin123"); setError("");
              }}>Administrator</button>
            </div>}
          </form>
        {verification.modal}
        <div className="auth-switch">New to EV Rental Hub? <Link to="/register">Create a customer account</Link></div>
      </div>
      {import.meta.env.DEV && <div style={{ marginTop: 13 }}><DemoNotice compact /></div>}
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
  const verification = useDemoVerification();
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
    let timeout: number | undefined;
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      if (import.meta.env.DEV && !await verification.request(phone)) return;
      controller.signal.throwIfAborted();
      timeout = window.setTimeout(() => controller.abort(), 20000);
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
          <PasswordInput name="password" required minLength={6}
            maxLength={register ? 100 : undefined} placeholder={register ? "6 to 100 characters" : "Your password"} autoComplete={register ? "new-password" : "current-password"} />
        </label>
        {register ? <ConfirmPasswordInput/> : <div className="auth-row"><ResetAccessButton/></div>}
        {register && <label className="consent-row"><input name="terms" type="checkbox" required /><span>I agree to the rental terms.</span></label>}
        {error && <div role="alert" className="form-error boxed" style={{ overflowWrap: "anywhere", marginBottom: 10 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <><Loader2 size={15} className="spin" /> {register ? "Creating account..." : "Signing in..."}</>
            : <>{register ? "Create Account" : "Sign in"} <ArrowRight size={15} /></>}
        </button>
      </fieldset>
    </form>
    {verification.modal}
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
