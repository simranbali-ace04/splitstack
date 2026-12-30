import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Lock, Mail, User } from "lucide-react";
import AuthLayout from "../components/auth/AuthLayout.jsx";
import Alert from "../components/ui/Alert.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import { useAuth } from "../context/AuthContext.jsx";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateRegistration(values) {
  const errors = {};
  const name = values.name.trim();

  if (!name) {
    errors.name = "Full name is required.";
  }

  const email = values.email.trim();
  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (values.password.length < 6) {
    errors.password = "Password must be at least 6 characters.";
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (!values.acceptedTerms) {
    errors.acceptedTerms = "You must accept the terms to create an account.";
  }

  return errors;
}

function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    acceptedTerms: false,
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    const nextValue = type === "checkbox" ? checked : value;

    setValues((current) => ({ ...current, [name]: nextValue }));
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

    const nextErrors = validateRegistration(values);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setIsSubmitting(true);
    setSubmitError("");

    try {
      const email = values.email.trim().toLowerCase();
      await register({
        name: values.name,
        email,
        password: values.password,
      });
      navigate("/login", {
        replace: true,
        state: {
          registeredEmail: email,
          message: "Account created successfully. Log in to continue.",
        },
      });
    } catch (error) {
      setSubmitError(
        error?.message || "Unable to create your account. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account."
      subtitle="Start splitting shared expenses with your people."
    >
      {submitError ? (
        <Alert variant="error" className="mb-5">
          {submitError}
        </Alert>
      ) : null}

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <Input
          label="Full name"
          name="name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={values.name}
          onChange={handleChange}
          error={errors.name}
          leadingIcon={<User className="size-4" aria-hidden="true" />}
          disabled={isSubmitting}
        />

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
          autoComplete="new-password"
          placeholder="At least 6 characters"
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

        <Input
          label="Confirm password"
          name="confirmPassword"
          type={showConfirmPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="Repeat your password"
          value={values.confirmPassword}
          onChange={handleChange}
          error={errors.confirmPassword}
          leadingIcon={<Lock className="size-4" aria-hidden="true" />}
          disabled={isSubmitting}
          trailingAction={
            <button
              type="button"
              onClick={() =>
                setShowConfirmPassword((visible) => !visible)
              }
              aria-label={
                showConfirmPassword
                  ? "Hide confirmed password"
                  : "Show confirmed password"
              }
              className="focus-ring inline-flex size-8 items-center justify-center rounded-[2px] text-muted transition-colors hover:bg-hover hover:text-ink"
            >
              {showConfirmPassword ? (
                <EyeOff className="size-4" aria-hidden="true" />
              ) : (
                <Eye className="size-4" aria-hidden="true" />
              )}
            </button>
          }
        />

        <div className="space-y-1.5 pt-1">
          <label
            htmlFor="register-terms"
            className="flex cursor-pointer items-start gap-2.5 text-xs leading-5 text-muted"
          >
            <input
              id="register-terms"
              name="acceptedTerms"
              type="checkbox"
              checked={values.acceptedTerms}
              onChange={handleChange}
              disabled={isSubmitting}
              aria-invalid={errors.acceptedTerms ? "true" : undefined}
              aria-describedby={
                errors.acceptedTerms ? "register-terms-error" : undefined
              }
              className="focus-ring mt-0.5 size-4 shrink-0 cursor-pointer rounded-[2px] border border-line accent-coral"
            />
            <span>I agree to the Terms of Service and Privacy Policy.</span>
          </label>
          {errors.acceptedTerms ? (
            <p
              id="register-terms-error"
              className="text-xs font-medium text-negative"
            >
              {errors.acceptedTerms}
            </p>
          ) : null}
        </div>

        <Button
          type="submit"
          size="lg"
          loading={isSubmitting}
          loadingLabel="Creating account…"
          className="mt-2 w-full"
        >
          Create account
        </Button>
      </form>

      <div className="mt-6 border-t border-dashed border-line pt-5 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link
          to="/login"
          className="focus-ring rounded-[2px] font-bold text-coral underline decoration-coral/40 underline-offset-4 transition-colors hover:text-[#bd3023]"
        >
          Log in
        </Link>
      </div>
    </AuthLayout>
  );
}

export default RegisterPage;
