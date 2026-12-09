import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, ShieldCheck, Zap } from "lucide-react";
import { useApp } from "../context/AppContext";
import PhotoCredits from "../components/PhotoCredits";
import LoginStoryVideo from "../components/LoginStoryVideo";
import {
  generateDemoOtp,
  isValidIndianMobileNumber,
  maskMobileNumber,
} from "../utils/demoOtp";

const OTP_LIFETIME_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export default function Register() {
  const { registerCustomer, toast } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState("details");
  const [pendingDetails, setPendingDetails] = useState(null);
  const [otp, setOtp] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpExpiresAt, setOtpExpiresAt] = useState(0);
  const [otpAttempts, setOtpAttempts] = useState(0);
  const [otpError, setOtpError] = useState("");
  const [accountError, setAccountError] = useState("");
  const {
    register: formRegister,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      name: "",
      mobile: "",
      email: "",
      address: "",
      emergencyName: "",
      emergencyMobile: "",
      password: "",
      confirmPassword: "",
    },
  });
  const password = watch("password");

  const issueOtp = () => {
    setOtp(generateDemoOtp());
    setOtpExpiresAt(Date.now() + OTP_LIFETIME_MS);
    setOtpAttempts(0);
    setOtpInput("");
    setOtpError("");
  };

  const requestOtp = (data) => {
    if (!isValidIndianMobileNumber(data.mobile)) return;
    setPendingDetails(data);
    setAccountError("");
    issueOtp();
    setStep("verify");
  };

  const verifyOtp = async (event) => {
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

    try {
      const result = await registerCustomer(pendingDetails);
      if (!result.ok) {
        setAccountError(result.message);
        return;
      }
      toast(`Customer account created · ${result.customer.id}`);
      navigate("/customer");
    } catch (error) {
      setAccountError(error.message || "Could not create the account.");
    }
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
          <span>Already registered?</span>
          <Link to="/login">
            Sign in <ArrowRight size={14} />
          </Link>
        </div>
      </header>
      <div className="login-layout">
        <section className="login-story login-story-video">
          <LoginStoryVideo />
          <div className="login-story-copy">
            <span className="section-kicker">WELCOME TO EV RENTAL HUB</span>
            <h1>
              Make room
              <br />
              for your <span>next ride.</span>
            </h1>
            <p>
              Create a customer account to manage your rentals and bookings.
            </p>
            <div className="login-trust">
              <ShieldCheck size={17} />
              Demo account · No real SMS is sent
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
                {step === "details" ? "NEW CUSTOMER" : "MOBILE VERIFICATION"}
              </span>
              <h2>
                {step === "details"
                  ? "Create your account"
                  : "Verify your mobile"}
              </h2>
              <p>
                {step === "details"
                  ? "Enter your details to get started."
                  : `Enter the demo code for ${maskMobileNumber(pendingDetails?.mobile)}.`}
              </p>
            </div>

            {step === "details" ? (
              <form
                className="auth-details-form"
                onSubmit={handleSubmit(requestOtp)}
              >
                <label htmlFor="register-name">Full name</label>
                <input
                  id="register-name"
                  autoComplete="name"
                  {...formRegister("name", {
                    required: "Enter your full name",
                  })}
                />
                {errors.name && (
                  <span className="err">{errors.name.message}</span>
                )}

                <label htmlFor="register-mobile">Mobile number</label>
                <input
                  id="register-mobile"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="10-digit Indian mobile number"
                  {...formRegister("mobile", {
                    required: "Enter your mobile number",
                    validate: (value) =>
                      isValidIndianMobileNumber(value) ||
                      "Enter a valid 10-digit Indian mobile number",
                  })}
                />
                {errors.mobile && (
                  <span className="err">{errors.mobile.message}</span>
                )}

                <label htmlFor="register-email">Email address</label>
                <input
                  id="register-email"
                  type="email"
                  autoComplete="email"
                  {...formRegister("email", {
                    required: "Enter your email address",
                    pattern: {
                      value: /^\S+@\S+\.\S+$/,
                      message: "Enter a valid email address",
                    },
                  })}
                />
                {errors.email && (
                  <span className="err">{errors.email.message}</span>
                )}

                <label htmlFor="register-address">Home address</label>
                <input
                  id="register-address"
                  autoComplete="street-address"
                  {...formRegister("address", {
                    required: "Enter your home address",
                  })}
                />
                {errors.address && (
                  <span className="err">{errors.address.message}</span>
                )}

                <h4>
                  Emergency contact <span className="muted">(optional)</span>
                </h4>
                <label htmlFor="register-emergency-name">Name</label>
                <input
                  id="register-emergency-name"
                  {...formRegister("emergencyName")}
                />
                <label htmlFor="register-emergency-mobile">Mobile</label>
                <input
                  id="register-emergency-mobile"
                  type="tel"
                  {...formRegister("emergencyMobile")}
                />

                <label htmlFor="register-password">Password</label>
                <input
                  id="register-password"
                  type="password"
                  autoComplete="new-password"
                  {...formRegister("password", {
                    required: "Create a password",
                    minLength: {
                      value: 8,
                      message: "Use at least 8 characters",
                    },
                  })}
                />
                {errors.password && (
                  <span className="err">{errors.password.message}</span>
                )}

                <label htmlFor="register-confirm-password">
                  Confirm password
                </label>
                <input
                  id="register-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  {...formRegister("confirmPassword", {
                    required: "Confirm your password",
                    validate: (value) =>
                      value === password || "Passwords do not match",
                  })}
                />
                {errors.confirmPassword && (
                  <span className="err">{errors.confirmPassword.message}</span>
                )}

                <p className="muted auth-demo-note">
                  Demo only: passwords are stored in this browser. No SMS is
                  sent.
                </p>
                <button className="btn primary login-submit" type="submit">
                  Get demo OTP <ArrowRight size={16} />
                </button>
              </form>
            ) : (
              <form className="otp-step-form" onSubmit={verifyOtp}>
                <div className="otp-demo-code" role="status">
                  <b>Demo OTP: {otp || "Unavailable"}</b>
                  <small>
                    Demo only: not sent by SMS. Expires in 5 minutes; up to 5
                    attempts.
                  </small>
                </div>
                <label htmlFor="register-otp">6-digit verification code</label>
                <input
                  id="register-otp"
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
                {accountError && <span className="err">{accountError}</span>}
                <button className="btn primary login-submit" type="submit">
                  Verify & create account <ArrowRight size={16} />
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
                      setStep("details");
                      setOtp("");
                      setOtpError("");
                      setOtpInput("");
                    }}
                  >
                    Change details
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </div>
      <PhotoCredits />
    </main>
  );
}
