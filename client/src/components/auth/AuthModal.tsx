
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  FormEvent,
} from "react";

import {
  Activity,
  X,
  Eye,
  EyeOff,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import {
  useAuth,
} from "../../context/AuthContext";

type AuthMode = "LOGIN" | "SIGNUP";

interface AuthModalProps {
  onClose: () => void;
}

export default function AuthModal({
  onClose,
}: AuthModalProps) {
  const { login, signup } = useAuth();

  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const [mode, setMode] =
    useState<AuthMode>("LOGIN");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [showPassword, setShowPassword] =
    useState(false);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const isSignup = mode === "SIGNUP";

  useEffect(() => {
    const dialog = dialogRef.current;

    if (!dialog) {
      return;
    }

    dialog.showModal();

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function changeMode(nextMode: AuthMode) {
    if (submitting) {
      return;
    }

    setMode(nextMode);
    setError(null);
    setPassword("");
    setShowPassword(false);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting) {
      return;
    }

    setError(null);

    if (
      isSignup &&
      name.trim().length < 2
    ) {
      setError(
        "Please enter a name with at least 2 characters."
      );
      return;
    }

    if (
      isSignup &&
      password.length < 8
    ) {
      setError(
        "Password must contain at least 8 characters."
      );
      return;
    }

    if (
      new TextEncoder().encode(password)
        .length > 72
    ) {
      setError(
        "Password must not exceed 72 bytes."
      );
      return;
    }

    setSubmitting(true);

    try {
      if (isSignup) {
        await signup({
          name: name.trim(),
          email: email.trim(),
          password,
        });
      } else {
        await login({
          email: email.trim(),
          password,
        });
      }

      onClose();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClass =
    "w-full rounded-xl border border-app-border " +
    "bg-app-bg px-3.5 py-3 text-sm text-app-text " +
    "placeholder:text-app-muted/70 " +
    "focus:border-app-primary disabled:opacity-60";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="auth-title"
      onCancel={(event) => {
        event.preventDefault();

        if (!submitting) {
          onClose();
        }
      }}
      className="fixed inset-0 m-auto
        max-h-[90dvh] w-[calc(100%-2rem)]
        max-w-md overflow-y-auto
        rounded-2xl border border-app-border
        bg-app-surface p-0 text-app-text
        shadow-2xl backdrop:bg-black/70
        backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-7">
        {/* Modal header */}
        <div className="flex items-center justify-between">
          <div className="flex size-11 items-center justify-center rounded-xl bg-app-primary text-app-bg">
            <Activity
              size={25}
              strokeWidth={2.5}
              aria-hidden="true"
            />
          </div>

          <button
            type="button"
            aria-label="Close authentication dialog"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-2 text-app-muted hover:bg-app-elevated hover:text-app-text disabled:opacity-50"
          >
            <X size={21} aria-hidden="true" />
          </button>
        </div>

        <h2
          id="auth-title"
          className="mt-5 text-2xl font-bold tracking-tight"
        >
          {isSignup
            ? "Join the game"
            : "Welcome back"}
        </h2>

        <p className="mt-2 text-sm leading-relaxed text-app-muted">
          {isSignup
            ? "Create your free fan account to predict, chat and explore the match."
            : "Sign in to make predictions, join the chat and ask match questions."}
        </p>

        {/* Mode selector */}
        <div
          role="group"
          aria-label="Authentication mode"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-app-bg p-1"
        >
          {(
            [
              ["LOGIN", "Sign in"],
              ["SIGNUP", "Sign up"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={submitting}
              aria-pressed={mode === value}
              onClick={() => changeMode(value)}
              className={`rounded-lg px-3 py-2.5
                text-sm font-medium
                ${
                  mode === value
                    ? "bg-app-elevated text-app-primary"
                    : "text-app-muted hover:text-app-text"
                }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Authentication form */}
        <form
          onSubmit={handleSubmit}
          className="mt-5 space-y-4"
        >
          {isSignup && (
            <div>
              <label
                htmlFor="auth-name"
                className="mb-2 block text-sm font-medium"
              >
                Display name
              </label>

              <input
                id="auth-name"
                type="text"
                autoComplete="nickname"
                value={name}
                onChange={(event) =>
                  setName(event.target.value)
                }
                minLength={2}
                maxLength={50}
                required
                disabled={submitting}
                placeholder="Cricket fan"
                className={inputClass}
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-2 block text-sm font-medium"
            >
              Email address
            </label>

            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              required
              disabled={submitting}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="mb-2 block text-sm font-medium"
            >
              Password
            </label>

            <div className="relative">
              <input
                id="auth-password"
                type={
                  showPassword
                    ? "text"
                    : "password"
                }
                autoComplete={
                  isSignup
                    ? "new-password"
                    : "current-password"
                }
                value={password}
                onChange={(event) =>
                  setPassword(event.target.value)
                }
                required
                minLength={isSignup ? 8 : 1}
                disabled={submitting}
                aria-describedby={
                  isSignup
                    ? "password-hint"
                    : undefined
                }
                placeholder="Enter your password"
                className={`${inputClass} pr-12`}
              />

              <button
                type="button"
                disabled={submitting}
                aria-label={
                  showPassword
                    ? "Hide password"
                    : "Show password"
                }
                onClick={() =>
                  setShowPassword((value) => !value)
                }
                className="absolute inset-y-0 right-0
                  flex items-center px-3
                  text-app-muted hover:text-app-text"
              >
                {showPassword ? (
                  <EyeOff
                    size={18}
                    aria-hidden="true"
                  />
                ) : (
                  <Eye
                    size={18}
                    aria-hidden="true"
                  />
                )}
              </button>
            </div>

            {isSignup && (
              <p
                id="password-hint"
                className="mt-2 text-xs text-app-muted"
              >
                At least 8 characters.
              </p>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2
                rounded-lg border border-red-500/20
                bg-red-500/10 p-3 text-xs
                leading-relaxed text-app-danger"
            >
              <AlertCircle
                size={16}
                className="shrink-0"
                aria-hidden="true"
              />

              <span className="break-words">
                {error}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center
              justify-center gap-2 rounded-xl
              bg-app-primary px-4 py-3
              text-sm font-semibold text-app-bg
              transition-colors hover:bg-emerald-300
              disabled:opacity-60"
          >
            {submitting && (
              <LoaderCircle
                size={17}
                aria-hidden="true"
                className="motion-safe:animate-spin"
              />
            )}

            {submitting
              ? isSignup
                ? "Creating account..."
                : "Signing in..."
              : isSignup
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-app-muted">
          {isSignup
            ? "Already have an account?"
            : "New to Krikbuzz Live?"}

          {" "}

          <button
            type="button"
            disabled={submitting}
            onClick={() =>
              changeMode(
                isSignup ? "LOGIN" : "SIGNUP"
              )
            }
            className="font-medium text-app-primary hover:underline"
          >
            {isSignup
              ? "Sign in"
              : "Create an account"}
          </button>
        </p>
      </div>
    </dialog>
  );
}
