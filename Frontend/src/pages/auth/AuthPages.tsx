import { customerLanding } from "../../services/rentalRules";
import { apiFetch, customerConnection, getBackendHealth, registerUser } from "../../services/adminApi";
import { PasswordInput, ConfirmPasswordInput, ResetAccessButton, useDemoVerification } from "./AuthControls";
import { registerCustomer } from "../../services/customerApi";
import { registerDeliveryPerson } from "../../services/deliveryApi";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft, ArrowRight, Bike, Gift, Loader2, Mail, MapPin, Phone,
  ShieldCheck, Truck, User, UserPlus, Users, Zap,
} from "lucide-react";
import { useApp } from "../../context/AppContext";
import type { Role } from "../../data/seed";
import { Logo, ThemeToggle } from "../../components/ui";

const roleOptions: { role: Role; label: string; desc: string; icon: React.ElementType }[] = [
  { role: "customer", label: "Customer", desc: "Rent & ride", icon: User },
  { role: "delivery", label: "Delivery", desc: "Field tasks", icon: Truck },
  { role: "admin", label: "Admin", desc: "Fleet control", icon: ShieldCheck },
];

function AdminConnection() {
  const [label, setLabel] = useState("Checking API");
  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const result = await getBackendHealth(AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]));
        if (!controller.signal.aborted) setLabel(result?.status === "healthy" && result.connected !== false ? "API online" : "API unavailable");
      } catch {
        if (!controller.signal.aborted) setLabel("API unavailable");
      }
    }, 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, []);
  return <span role="status" className="admin-connection"><ShieldCheck size={16} />{label}</span>;
}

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
            <img src="/images/scooter-red.jpg" alt="Red scooter on a beach at sunset" />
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
  const { state } = useLocation();
  const [role, setRole] = useState<Role>(state?.role === "admin" || state?.role === "delivery" ? state.role : "customer");
  const [sending, setSending] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [issues, setIssues] = useState({ phone: "", password: "" });
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => { pending.current?.abort(); }, []);

  async function submitAdmin(event: React.FormEvent) {
    event.preventDefault();
    if (pending.current || role !== "admin") return;
    setError("");
    const validation = {
      phone: /^(?:\+?91)?\d{10}$/.test(phone.replace(/[\s-]/g, "")) ? "" : "Enter a 10-digit number, optionally prefixed with +91.",
      password: password.trim() ? "" : "Password is required.",
    };
    setIssues(validation);
    if (validation.phone || validation.password) {
      event.currentTarget.querySelector<HTMLInputElement>(validation.phone ? '[name="phone"]' : '[name="password"]')?.focus();
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setSending(true);
    try {
      const result = await loginWithBackend(role, phone, password, name, controller.signal);
      if (controller.signal.aborted) return;
      if (!result.ok || result.role !== "admin") return setError(result.error || "Unable to sign in.");
      toast("success", "Login successful. Welcome to EV Rental Hub.");
      navigate("/" + result.role, { replace: true });
    } finally {
      pending.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }

  function chooseRole(next: Role) {
    if (role === next) return;
    setPassword("");
    setName("");
    setPhone("");
    setError("");
    setIssues({ phone: "", password: "" });
    setRole(next);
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
      {role === "delivery" ? <DeliveryForm onBusy={setSending} /> : role === "customer" ? <CustomerAuthForm onBusy={setSending} /> : (
        <div className="auth-form">
        <form noValidate onSubmit={submitAdmin} onInput={() => setError("")} aria-busy={sending}>
          <AdminConnection />
          <div className="role-note"><ShieldCheck size={13} /><span>You're signing in as an <b>admin</b>. Redirects to <b>/admin</b> after verification.</span></div>
          <label className="field"><span className="field-label">Full name (optional)</span>
            <div className="input-icon"><User size={15} /><input name="name" disabled={sending} value={name} onChange={e => setName(e.target.value)} placeholder="Your full name" autoComplete="name" /></div>
          </label>
          <label className="field"><span className="field-label">Phone number</span>
            <div className="input-icon"><Phone size={15} /><input name="phone" disabled={sending} aria-invalid={!!issues.phone} aria-describedby="admin-phone-hint" value={phone} onChange={e => { setPhone(e.target.value); setIssues(prev => ({ ...prev, phone: "" })); }} placeholder="10-digit mobile number" inputMode="tel" required autoComplete="tel" /></div>
            <span id="admin-phone-hint" className={issues.phone ? "form-error" : "field-hint"} aria-live="polite">{issues.phone || "Indian mobile number"}</span>
          </label>
          <label className="field"><span className="field-label">Admin password</span>
            <PasswordInput name="password" disabled={sending} aria-invalid={!!issues.password} aria-describedby={issues.password ? "admin-password-error" : undefined} value={password} onChange={e => { setPassword(e.target.value); setIssues(prev => ({ ...prev, password: "" })); }}
              placeholder="Your password" required autoComplete="current-password"/>
            {issues.password && <span id="admin-password-error" role="alert" className="form-error">{issues.password}</span>}
          </label>
          <div className="auth-row"><ResetAccessButton/></div>
          {error && <div role="alert" className="form-error boxed" style={{ marginBottom: 10 }}>{error}</div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
            {sending ? <><Loader2 size={15} className="spin"/> Signing in...</> : <>Sign in <ArrowRight size={15}/></>}
          </button>
        </form>
          <div className="auth-switch">New to EV Rental Hub? <Link to="/register" state={{ rentalBikeId: state?.rentalBikeId, rental: state?.rental }}>Create a customer account</Link></div>
        </div>
      )}
    </AuthShell>
  );
}

function CustomerAuthForm({ register = false, common = false, onBusy }: {
  register?: boolean;
  common?: boolean;
  onBusy?: (value: boolean) => void;
}) {
  const { loginWithBackend, toast } = useApp();
  const navigate = useNavigate();
  const { state, search } = useLocation();
  const urlRef = new URLSearchParams(search).get("ref")?.trim().toUpperCase() || "";
  const [referralCode, setReferralCode] = useState(urlRef);
  const [refInfo, setRefInfo] = useState<{ valid: boolean; message: string } | null>(null);
  const [checkingRef, setCheckingRef] = useState(false);
  const [completed, setCompleted] = useState(false);
  const emailVerification = useDemoVerification("email");
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  useEffect(() => {
    if (!register || common || !referralCode.trim()) {
      setRefInfo(null);
      return;
    }
    const code = referralCode.trim().toUpperCase();
    if (code.length < 4) return;
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      setCheckingRef(true);
      apiFetch<{ valid: boolean; message: string }>(
        "/customer/referrals/validate",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({ code }),
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(10000)]),
        },
        customerConnection,
      )
        .then((res) => {
          if (!ctrl.signal.aborted) {
            setRefInfo({ valid: !!res?.valid, message: res?.message || "" });
            setCheckingRef(false);
          }
        })
        .catch(() => {
          if (!ctrl.signal.aborted) setCheckingRef(false);
        });
    }, 350);
    return () => {
      ctrl.abort();
      window.clearTimeout(timer);
    };
  }, [register, common, referralCode]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || completed) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const read = (key: string) => String(fields.get(key) ?? "");
    const name = read("name").trim();
    const email = read("email").trim();
    const phone = read("phone").trim();
    const area = read("area").trim();
    const password = read("password");
    setError("");
    const validation: Record<string, string> = {};
    if (register) {
      if (common && !name) validation.name = "Full name is required.";
      if (!common && (name.length < 2 || name.length > 100)) validation.name = "Enter a full name of 2 to 100 characters.";
      if (common && !/^\+?\d{7,15}$/.test(phone.replace(/[ ()-]/g, "")))
        validation.phone = "Enter 7 to 15 digits with an optional country code.";
      if (!common && !/^(?:\+91)?[6-9]\d{9}$/.test(phone)) validation.phone = "Enter a 10-digit Indian mobile number starting with 6 to 9, optionally prefixed with +91.";
    }
    if (!email) validation.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || (register && !common && email.length > 150) ||
      !form.querySelector<HTMLInputElement>('[name="email"]')?.validity.valid) validation.email = "Enter a valid email address.";
    if (common && !area) validation.area = "Area is required.";
    if (register && !common && (!area || area.length > 80)) validation.area = "Enter an area of up to 80 characters.";
    if (!common && !password.trim()) validation.password = "Password is required.";
    else if (!common && (password.length < 6 || (register && password.length > 100)))
      validation.password = register ? "Password must contain 6 to 100 characters." : "Password must contain at least 6 characters.";
    if (register) {
      if (!common && !read("confirmPassword")) validation.confirmPassword = "Confirm your password.";
      else if (!common && password !== read("confirmPassword")) validation.confirmPassword = "Passwords do not match.";
      if (!fields.has("terms")) validation.terms = "Please accept the rental terms.";
    }
    setIssues(validation);
    const first = Object.keys(validation)[0];
    if (first) {
      form.querySelector<HTMLInputElement>('[name="' + first + '"]')?.focus();
      return;
    }

    const controller = new AbortController();
    pending.current = controller;
    let timeout: number | undefined;
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      if (import.meta.env.DEV && !register && !common && !(await emailVerification.request(email))) return;
      controller.signal.throwIfAborted();
      timeout = window.setTimeout(() => controller.abort(), 20000);
      if (common) {
        await registerUser({ name, phone, email, area }, controller.signal);
        controller.signal.throwIfAborted();
        setCompleted(true);
        toast("success", "Registration completed successfully.");
      } else if (register) {
        if (referralCode.trim() && refInfo && !refInfo.valid) {
          throw new Error(refInfo.message || "Enter a valid referral code or clear the field.");
        }
        await registerCustomer(
          { name, email, phone, password, area, referralCode: referralCode.trim() || undefined },
          controller.signal,
        );
        controller.signal.throwIfAborted();
        form.reset();
        toast("success", "Account created successfully. Please sign in.");
        navigate("/login", { replace: true, state: { role: "customer", rentalBikeId: state?.rentalBikeId, rental: state?.rental } });
      } else {
        const result = await loginWithBackend("customer", email, password, undefined, controller.signal);
        controller.signal.throwIfAborted();
        if (!result.ok) throw new Error(result.error || "Unable to sign in.");
        form.reset();
        toast("success", "Login successful. Welcome to EV Rental Hub.");
        navigate(customerLanding(state?.rentalBikeId), { replace: true, state: state?.rental });
      }
    } catch (err) {
      if (pending.current !== controller) return;
      setError(controller.signal.aborted
        ? common ? "Registration timed out. Contact support before submitting again."
        : register ? "Registration timed out. Try signing in before submitting again." : "Sign-in timed out. Please try again."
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

  if (completed) return <div className="auth-form" role="status">
    <p>Registration completed successfully. Contact support about account access before registering again.</p>
    <Link to="/" className="btn btn-primary btn-block">Back to homepage</Link>
  </div>;

  return <div className="auth-form">
    <form onSubmit={submit} onInput={event => {
      setError("");
      const field = (event.target as HTMLInputElement).name;
      if (issues[field]) setIssues(previous => ({ ...previous, [field]: "" }));
    }} noValidate aria-busy={busy}>
      <fieldset disabled={busy} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
        {register && <div className="register-grid">
          <label className="field"><span className="field-label">Full name <i>*</i></span>
            <div className="input-icon"><User size={15} /><input name="name" aria-invalid={!!issues.name} aria-describedby={issues.name ? "name-error" : undefined} placeholder="Your name" required minLength={common ? undefined : 2} maxLength={common ? undefined : 100} autoComplete="name" /></div>
          {issues.name && <span id="name-error" role="alert" className="form-error">{issues.name}</span>}
          </label>
          <label className="field"><span className="field-label">Mobile number <i>*</i></span>
            <div className="input-icon"><Phone size={15} /><input name="phone" aria-invalid={!!issues.phone} aria-describedby={issues.phone ? "phone-error" : undefined} type="tel" placeholder={common ? "Mobile number" : "10-digit number"} required autoComplete="tel" /></div>
          {issues.phone && <span id="phone-error" role="alert" className="form-error">{issues.phone}</span>}
          </label>
        </div>}
        <label className="field"><span className="field-label">Email address <i>*</i></span>
          <div className="input-icon"><Mail size={15} /><input name="email" type="email" placeholder="you@example.in" required maxLength={register && !common ? 150 : undefined} aria-invalid={!!issues.email} aria-describedby={issues.email ? "login-email-error" : undefined} autoComplete={register ? "email" : "username"} autoCapitalize="none" /></div>
          {issues.email && <span id="login-email-error" role="alert" className="form-error">{issues.email}</span>}
        </label>
        {register && <label className="field"><span className="field-label">Area <i>*</i></span>
          <div className="input-icon"><MapPin size={15} /><input name="area" aria-invalid={!!issues.area} aria-describedby={issues.area ? "area-error" : undefined} required list="customer-areas" maxLength={common ? undefined : 80} placeholder="Choose or enter your area" autoComplete="address-level3" /></div>
          <datalist id="customer-areas">{["Madhapur", "Hitech City", "Gachibowli", "Jubilee Hills", "Banjara Hills", "Kukatpally", "Secunderabad", "Financial District"].map(a => <option key={a} value={a} />)}</datalist>
        {issues.area && <span id="area-error" role="alert" className="form-error">{issues.area}</span>}
          </label>}
        {!common && <>
        <label className="field"><span className="field-label">Password <i>*</i></span>
          <PasswordInput name="password" aria-invalid={!!issues.password} aria-describedby={issues.password ? "login-password-error" : undefined} required minLength={6}
            maxLength={register ? 100 : undefined} placeholder={register ? "6 to 100 characters" : "Your password"} autoComplete={register ? "new-password" : "current-password"} />
          {issues.password && <span id="login-password-error" role="alert" className="form-error">{issues.password}</span>}
        </label>
        {register ? <ConfirmPasswordInput error={issues.confirmPassword}/> : <div className="auth-row"><ResetAccessButton customer/></div>}
        </>}
        {register && !common && (
          <label className="field">
            <span className="field-label">Referral code (optional)</span>
            <div className="input-icon">
              <Gift size={15} />
              <input
                name="referralCode"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                maxLength={16}
                placeholder="Friend's code (auto-filled from invite link)"
                autoCapitalize="characters"
              />
            </div>
            {checkingRef && <span className="field-hint">Checking referral code…</span>}
            {!checkingRef && refInfo && (
              <span className={refInfo.valid ? "field-hint" : "form-error"} role="status">
                {refInfo.message}
              </span>
            )}
          </label>
        )}
        {register && <label className="consent-row"><input name="terms" aria-invalid={!!issues.terms} aria-describedby={issues.terms ? "terms-error" : undefined} type="checkbox" required /><span>I agree to the rental terms.</span></label>}
        {issues.terms && <span id="terms-error" role="alert" className="form-error">{issues.terms}</span>}
        {error && <div role="alert" className="form-error boxed" style={{ overflowWrap: "anywhere", marginBottom: 10 }}>{error}</div>}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? <><Loader2 size={15} className="spin" /> {common ? "Registering..." : register ? "Creating account..." : "Signing in..."}</>
            : register ? <><UserPlus size={15}/> {common ? "Register" : "Create Account"}</> : <>Sign in <ArrowRight size={15}/></>}
        </button>
      </fieldset>
    </form>
    {emailVerification.modal}
    {register && !common && !busy && <div className="auth-switch"><Link to="/register/common">Common registration (no password or dashboard access)</Link></div>}
    <div className="auth-switch">{register ? <>Already have an account? <Link to="/login" state={{ role: "customer", rentalBikeId: state?.rentalBikeId, rental: state?.rental }}>Sign in</Link></>
      : <>New to EV Rental Hub? <Link to="/register" state={{ rentalBikeId: state?.rentalBikeId, rental: state?.rental }}>Create a customer account</Link></>}</div>
  </div>;
}

export function RegisterPage({ common = false }: { common?: boolean }) {
  return <AuthShell>
    <div className="auth-form-head">
      <div className="eyebrow">Join the network</div>
      <h2>{common ? "Common registration" : "Create your rider account"}</h2>
      {common ? <p>This creates a customer record without a password. You cannot use it for email sign-in. For dashboard access, <Link to="/register">create a password account instead</Link>.</p>
        : <p>One account for rentals, swaps, payments and support.</p>}
    </div>
    <CustomerAuthForm key={common ? "common" : "customer"} register common={common} />

  </AuthShell>;
}
