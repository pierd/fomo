import { useAuthActions } from "@convex-dev/auth/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LocalePicker } from "./i18n/LocalePicker";
import { currentLocale } from "./i18n";

export function SignIn() {
  const { signIn } = useAuthActions();
  const { t } = useTranslation();
  const [step, setStep] = useState<"signIn" | "signUp">("signIn");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4">
      <form
        className="card w-full max-w-sm p-8"
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          setBusy(true);
          const formData = new FormData(event.currentTarget);
          signIn("password", formData)
            // Production redacts server errors, so the cause can't be told apart here.
            .catch((e) => {
              console.error(e);
              setError(step === "signIn" ? t("auth.signInFailed") : t("auth.signUpFailed"));
            })
            .finally(() => setBusy(false));
        }}
      >
        <h1 className="text-center text-3xl font-black tracking-tight">FOMO</h1>
        <p className="mt-1 mb-6 text-center text-sm text-muted">{t("app.tagline")}</p>
        <button
          type="button"
          disabled={busy}
          className="btn w-full gap-2 py-2.5"
          onClick={() => {
            setError(null);
            setBusy(true);
            // Leaves for Google and comes back signed in.
            signIn("google").catch((e) => {
              console.error(e);
              setError(t("auth.signInFailed"));
              setBusy(false);
            });
          }}
        >
          <GoogleLogo />
          {t("auth.google")}
        </button>
        <div className="my-4 flex items-center gap-3 text-xs text-muted" aria-hidden="true">
          <span className="h-px flex-1 bg-current opacity-30" />
          {t("auth.or")}
          <span className="h-px flex-1 bg-current opacity-30" />
        </div>
        <div className="space-y-3">
          <input
            name="email"
            placeholder={t("auth.email")}
            type="email"
            autoComplete="email"
            required
            className="input"
          />
          <input
            name="password"
            placeholder={t("auth.password")}
            type="password"
            autoComplete={step === "signIn" ? "current-password" : "new-password"}
            minLength={step === "signUp" ? 8 : undefined}
            title={step === "signUp" ? t("auth.passwordHint") : undefined}
            required
            className="input"
          />
          <input name="flow" type="hidden" value={step} />
          <input name="locale" type="hidden" value={currentLocale()} />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" disabled={busy} className="btn btn-primary w-full py-2.5">
            {step === "signIn" ? t("auth.signIn") : t("auth.signUp")}
          </button>
        </div>
        <div className="mt-5 text-center">
          <button
            type="button"
            className="text-sm text-muted underline underline-offset-4 hover:text-ink"
            onClick={() => {
              setError(null);
              setStep(step === "signIn" ? "signUp" : "signIn");
            }}
          >
            {step === "signIn" ? t("auth.signUpInstead") : t("auth.signInInstead")}
          </button>
        </div>
      </form>
      <LocalePicker />
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
