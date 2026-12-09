import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ShieldCheck, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";
import PhotoCredits from "../components/PhotoCredits";
import LoginStoryVideo from "../components/LoginStoryVideo";
import {
  generateDemoOtp,
  isValidIndianMobileNumber,
  maskMobileNumber,
  normalizeMobileNumber,
} from "../utils/demoOtp";

const OTP_LIFETIME_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export default function ForgotPassword() {
  const { customers, resetCustomerPassword, toast } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState("mobile");
  const [mobile, setMobile] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [otp, setOtp] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [otpError, setOtpError] = useState("");
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const issueOtp = () => {
    setOtp(generateDemoOtp());
    setOtpExpiresAt(Date.now() + OTP_LIFETIME_MS);
    setOtpAttempts(0);
    setOtpInput("");
    setOtpError("");
  };

  const requestOtp = (event) => {
    event.preventDefault();
    setError("");
    setOtpError("");
    if (!isValidIndianMobileNumber(mobile)) {
      setError("Enter a valid 10-digit Indian mobile number.");
      return;
    }
    const normalizedMobile = normalizeMobileNumber(mobile);
    const customer = customers.find(
      (entry) => normalizeMobileNumber(entry.mobile) === normalizedMobile,
    );
    if (!customer) {
      setError("No customer account matches this mobile number in the demo.");
      return;
    }
    setCustomerId(customer.id);
    issueOtp();
    setStep("verify");
  };

  const verifyOtp = (event) => {
    event.preventDefault();
    setOtpError("");
    if (otpAttempts >= MAX_OTP_ATTEMPTS) {
      setOtp("");
      setOtpError("Too many incorrect attempts. Request a new demo code.");
      return;
    }
    if (!otp || Date.now() >= otpExpiresAt) {
      setOtp("");
      setOtpError("This code has expired. Request a new demo code.");
      return;
    }
    if (!/^\d{6}$/.test(otpInput) || otpInput !== otp) {
      const attempts = otpAttempts + 1;
      setOtpAttempts(attempts);
      if (attempts >= MAX_OTP_ATTEMPTS) setOtp("");
      setOtpError(
        attempts >= MAX_OTP_ATTEMPTS
          ? "Too many incorrect attempts. Request a new demo code."
          : `Incorrect code. ${MAX_OTP_ATTEMPTS - attempts} attempts remaining.`,
      );
      return;
    }
    setOtp("");
    setStep("reset");
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Use at least 8 characters for your new password.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    const result = await resetCustomerPassword(customerId, password);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    toast("Password updated for this browser demo account.");
    navigate("/login");
  };

  return (
    <main className="login-page">
      <header className="login-topbar">
        <Link className="home-brand login-brand" to="/">
          <span className="brand-mark">
            <Zap size={19} fill="currentColor" />
          </span>
          <span>EV RENTAL HUB</span>
        </Link>
        <div>
          <span>Remembered it?</span>
          <Link to="/login">
            Sign in <ArrowRight size={14} />
          </Link>
        </div>
      </header>
      <div className="login-layout">
        <section className="login-story login-story-video">
          <LoginStoryVideo />
          <div className="login-story-copy">
            <span className="section-kicker">ACCOUNT RECOVERY</span>
            <h1>
              Back to your
              <br />
              <span>next ride.</span>
            </h1>
            <p>
              Verify the mobile number on your customer account, then choose a
              new password.
            </p>
            <div className="login-trust">
              <ShieldCheck size={17} />
              Demo OTP · No real SMS is sent
            </div>
          </div>
          <div className="login-side-footer">
            <span>Hyderabad</span>
            <span>·</span>
            <span>Electric rides, made easy</span>
          </div>
        </section>

        <section className="login-form-wrap">
          <div className="login-card">
            <Link className="login-back" to="/login">
              <ArrowLeft size={15} /> Back to sign in
            </Link>
            <div className="login-heading">
              <span className="login-icon">
                <Zap size={19} fill="currentColor" />
              </span>
              <span className="section-kicker">
                {step === "mobile"
                  ? "VERIFY YOUR ACCOUNT"
                  : step === "verify"
                    ? "MOBILE VERIFICATION"
                    : "NEW PASSWORD"}
              </span>
              <h2>
                {step === "mobile"
                  ? "Forgot password?"
                  : step === "verify"
                    ? "Enter your demo OTP"
                    : "Choose a new password"}
              </h2>
              <p>
                {step === "mobile"
                  ? "Enter the mobile number linked to your customer account."
                  : step === "verify"
                    ? `Enter the code for ${maskMobileNumber(mobile)}.`
                    : "Your new password must be at least 8 characters."}
              </p>
            </div>

            {step === "mobile" && (
              <form className="otp-step-form" onSubmit={requestOtp}>
                <label htmlFor="recovery-mobile">Mobile number</label>
                <input
                  id="recovery-mobile"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="10-digit Indian mobile number"
                  value={mobile}
                  onChange={(event) => setMobile(event.target.value)}
                  required
                />
                {error && <span className="err">{error}</span>}
                <p className="muted auth-demo-note">
                  Demo only: the OTP will be shown on this page; no SMS is sent.
                </p>
                <button className="btn primary login-submit" type="submit">
                  Get demo OTP <ArrowRight size={16} />
                </button>
              </form>
            )}

            {step === "verify" && (
              <form className="otp-step-form" onSubmit={verifyOtp}>
                <div className="otp-demo-code" role="status">
                  <b>Demo OTP: {otp || "Unavailable"}</b>
                  <small>
                    Demo only: not sent by SMS. Expires in 5 minutes; up to 5
                    attempts.
                  </small>
                </div>
                <label htmlFor="recovery-otp">6-digit verification code</label>
                <input
                  id="recovery-otp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={otpInput}
                  onChange={(event) =>
                    setOtpInput(
                      event.target.value.replace(/\D/g, "").slice(0, 6),
                    )
                  }
                  required
                />
                {otpError && <span className="err">{otpError}</span>}
                <button className="btn primary login-submit" type="submit">
                  Verify code <ArrowRight size={16} />
                </button>
                <div className="otp-actions">
                  <button
                    className="login-text-link"
                    type="button"
                    onClick={issueOtp}
                  >
                    Resend demo OTP
                  </button>
                  <button
                    className="login-text-link"
                    type="button"
                    onClick={() => {
                      setStep("mobile");
                      setOtp("");
                      setOtpError("");
                      setOtpInput("");
                    }}
                  >
                    Change number
                  </button>
                </div>
              </form>
            )}

            {step === "reset" && (
              <form className="otp-step-form" onSubmit={resetPassword}>
                <label htmlFor="recovery-password">New password</label>
                <input
                  id="recovery-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={8}
                />
                <label htmlFor="recovery-confirm-password">
                  Confirm new password
                </label>
                <input
                  id="recovery-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  required
                  minLength={8}
                />
                {error && <span className="err">{error}</span>}
                <p className="muted auth-demo-note">
                  This updates the demo account saved in this browser only.
                </p>
                <button className="btn primary login-submit" type="submit">
                  Save new password <ArrowRight size={16} />
                </button>
              </form>
            )}
          </div>
        </section>
      </div>
      <PhotoCredits />
    </main>
  );
}
