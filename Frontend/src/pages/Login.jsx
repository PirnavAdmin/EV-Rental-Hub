import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { useApp } from "../context/AppContext";
import PhotoCredits from "../components/PhotoCredits";
import LoginStoryVideo from "../components/LoginStoryVideo";

const NAMES = {
  admin: "Admin Owner",
};

export default function Login() {
  const [searchParams] = useSearchParams();
  const bikeId = searchParams.get("bikeId");
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      role: "customer",
      deliveryPersonId: "DP-001",
      customerId: "CUS-001",
      email: "rahul.reddy@customer.evhub.test",
      password: "demo123",
    },
  });
  const {
    login,
    authenticateCustomer,
    toast,
    deliveryPeople,
    customers,
  } = useApp();
  const navigate = useNavigate();
  const selectedRole = watch("role");
  const selectedCustomerId = watch("customerId");
  const selectedCustomer = customers.find(
    (entry) => entry.id === selectedCustomerId,
  );
  useEffect(() => {
    if (selectedRole === "customer" && selectedCustomer?.email) {
      setValue("email", selectedCustomer.email);
    }
  }, [selectedRole, selectedCustomer?.email, setValue]);
  const onSubmit = async (data) => {
    const deliveryPerson = deliveryPeople.find(
      (person) =>
        person.id === data.deliveryPersonId && person.status === "Active",
    );
    const customer = customers.find(
      (entry) =>
        entry.id === data.customerId && entry.accountStatus !== "Suspended",
    );
    if (data.role === "delivery" && !deliveryPerson) {
      toast("Choose an active delivery-person account");
      return;
    }
    if (data.role === "customer" && !customer) {
      toast("Choose an active customer account");
      return;
    }
    if (
      data.role === "customer" &&
      data.email.toLowerCase() !== customer.email?.toLowerCase()
    ) {
      toast("Customer email does not match the selected account");
      return;
    }
    if (
      data.role === "customer" &&
      !(await authenticateCustomer(customer, data.password))
    ) {
      toast("Incorrect customer password");
      return;
    }
    login(
      data.role,
      data.role === "delivery"
        ? deliveryPerson.name
        : data.role === "customer"
          ? customer.name
          : NAMES[data.role],
      data.deliveryPersonId,
      customer?.id,
    );
    toast("Signed in (demo mode)");
    const target =
      data.role === "customer" && bikeId
        ? `/customer/browse?bikeId=${encodeURIComponent(bikeId)}`
        : `/${data.role}`;
    navigate(target);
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
          <span>New to electric?</span>
          <Link to="/#bikes">
            Explore bikes <ArrowRight size={14} />
          </Link>
        </div>
      </header>
      <div className="login-layout">
        <section className="login-story login-story-video">
          <LoginStoryVideo />
          <div className="login-story-copy">
            <span className="section-kicker">YOUR NEXT RIDE STARTS HERE</span>
            <h1>
              Good to see
              <br />
              you <span>again.</span>
            </h1>
            <p>
              Sign in to manage your rental, check your bookings, and keep your
              next electric ride in reach.
            </p>
            <div className="login-trust">
              <ShieldCheck size={17} /> Demo sign-in · No real payment details
              required
            </div>
          </div>
          <div className="login-side-footer">
            <span>Hyderabad</span>
            <span>·</span>
            <span>Electric rides, made easy</span>
          </div>
        </section>

        <section className="login-form-wrap">
          <form className="login-card" onSubmit={handleSubmit(onSubmit)}>
            <Link className="login-back" to="/">
              <ArrowLeft size={15} /> Back to home
            </Link>
            <div className="login-heading">
              <span className="login-icon">
                <Zap size={19} fill="currentColor" />
              </span>
              <span className="section-kicker">WELCOME BACK</span>
              <h2>Sign in to your account</h2>
              <p>Use the demo account to explore the rental hub.</p>
            </div>
            <label htmlFor="login-role">Continue as</label>
            <select id="login-role" {...register("role")}>
              <option value="customer">Customer</option>
              <option value="delivery">Delivery person</option>
              <option value="admin">Admin</option>
            </select>
            {selectedRole === "delivery" && (
              <>
                <label htmlFor="login-delivery-person">Delivery person</label>
                <select
                  id="login-delivery-person"
                  {...register("deliveryPersonId", { required: true })}
                >
                  {deliveryPeople
                    .filter((person) => person.status === "Active")
                    .map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name} · {person.id}
                      </option>
                    ))}
                </select>
              </>
            )}
            {selectedRole === "customer" && (
              <>
                <label htmlFor="login-customer">Customer account</label>
                <select
                  id="login-customer"
                  {...register("customerId", { required: true })}
                >
                  {customers
                    .filter(
                      (customer) => customer.accountStatus !== "Suspended",
                    )
                    .map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name} · {customer.id}
                      </option>
                    ))}
                </select>
              </>
            )}
            <label htmlFor="login-email">Email address</label>
            <input
              id="login-email"
              type="email"
              autoComplete="username"
              placeholder="you@example.com"
              {...register("email", { required: "Enter your email address" })}
            />
            {errors.email && (
              <span className="err">{errors.email.message}</span>
            )}
            <label htmlFor="login-password">Password</label>
            <div className="login-password">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                {...register("password", {
                  required: "Enter your password",
                  minLength: { value: 4, message: "Use at least 4 characters" },
                })}
              />
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
            {errors.password && (
              <span className="err">{errors.password.message}</span>
            )}
            <button type="submit" className="btn primary login-submit">
              Sign in <ArrowRight size={16} />
            </button>
            {selectedRole === "customer" && (
              <div className="login-account-links">
                <Link to="/forgot-password" className="login-text-link">
                  Forgot password?
                </Link>
                <span>
                  New customer?{" "}
                  <Link to="/register" className="login-text-link">
                    Create account
                  </Link>
                </span>
              </div>
            )}
            <div className="login-demo-hint">
              <ShieldCheck size={15} />
              <span>
                <b>Demo mode</b>
                <small>
                  {selectedRole === "customer" &&
                  selectedCustomerId !== "CUS-001"
                    ? "Use this account's password; unregistered sample accounts accept the demo password."
                    : "Sample accounts accept any password with 4 or more characters."}
                </small>
              </span>
            </div>
            <p className="login-terms">
              This demonstration does not securely authenticate or process
              payments.
            </p>
          </form>
        </section>
      </div>
      <PhotoCredits />
    </main>
  );
}
