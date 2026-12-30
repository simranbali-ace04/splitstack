import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import Alert from "../components/ui/Alert.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { getSafeRedirectPath } from "../utils/getSafeRedirectPath.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateLogin(values) {
  const errors = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  }

  return errors;
}

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({
    email: location.state?.registeredEmail || "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => {
      if (!current[name]) return current;
      const next = { ...current };
      delete next[name];
      return next;
    });
    if (submitError) setSubmitError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const nextErrors = validateLogin(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError("");

    try {
      await login({ email: values.email, password: values.password });
      navigate(getSafeRedirectPath(location.state?.from), { replace: true });
    } catch (error) {
      setSubmitError(
        error?.message || "Unable to log in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back."
      subtitle="Log in to keep your shared expenses clear and settled."
    >
      {location.state?.message ? (
        <Alert variant="success" className="mb-5">
          {location.state.message}
        </Alert>
      ) : null}

      {submitError ? (
        <Alert variant="error" className="mb-5">
          {submitError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          onChange={handleChange}
          error={errors.email}
          leadingIcon={<Mail className="size-4" aria-hidden="true" />}
          disabled={isSubmitting}
        />

        <Input
          label="Password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Enter your password"
          value={values.password}
          onChange={handleChange}
          error={errors.password}
          leadingIcon={<Lock className="size-4" aria-hidden="true" />}
          disabled={isSubmitting}
          trailingAction={
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="focus-ring inline-flex size-8 items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          }
        />

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingLabel="Logging in…"
          className="mt-2 w-full"
        >
          Log in
        </Button>
      </form>

      <div className="mt-6 border-t border-dashed border-line pt-5 text-center text-sm text-muted">
        New to SplitStack?{" "}
        <Link
          to="/register"
          className="focus-ring rounded-[2px] font-bold text-coral underline decoration-coral/40 underline-offset-4 transition-colors hover:text-[#bd3023]"
        >
          Create an account
        </Link>
      </div>
    </AuthLayout>
  );
}

export default LoginPage;
