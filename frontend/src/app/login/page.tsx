"use client";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { MailCheck, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";
import { ShopShell } from "@/components/shop-shell";

type Step = "login" | "register" | "verify";
function PasswordNotice() {
  const params = useSearchParams();
  return params.get('passwordChanged') === '1' ? <p className="notice" role="status">Your password was changed and old sessions were signed out. Sign in with your new password.</p> : null;
}
export default function Login() {
  const [step, setStep] = useState<Step>("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [email, setEmail] = useState("");
  const [wait, setWait] = useState(0);
  const router = useRouter();
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);
  function finish() {
    const next = new URLSearchParams(window.location.search).get("next");
    router.replace(
      next === "checkout"
        ? "/checkout"
        : next === "admin"
          ? "/admin"
          : "/account",
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData(event.currentTarget);
    try {
      if (step === "verify") {
        await api("auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ email, code: form.get("code") }),
        });
        finish();
      } else if (step === "register") {
        const destination = String(form.get("email")).trim().toLowerCase();
        await api("auth/register", {
          method: "POST",
          body: JSON.stringify({
            email: destination,
            name: form.get("name"),
            password: form.get("password"),
          }),
        });
        setEmail(destination);
        setStep("verify");
        setWait(60);
        setNotice(
          "Your verification email has been sent. Check your inbox and spam folder.",
        );
      } else {
        await api("auth/login", {
          method: "POST",
          body: JSON.stringify({
            email: String(form.get("email")).trim(),
            password: form.get("password"),
          }),
        });
        finish();
      }
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api("auth/resend-code", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      setWait(60);
      setNotice("A new code has been sent. Previous codes no longer work.");
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <ShopShell
      title={
        step === "verify"
          ? "Check your inbox."
          : step === "register"
            ? "Your next favourite starts here."
            : "Welcome back."
      }
    >
      <div className="auth-layout">
        <div className="editorial-panel">
          <span className="eyebrow">OFFFORM MARKET / YOUR EVERYDAY</span>
          <h2>
            Good finds.
            <br />
            One account.
          </h2>
          <p>
            Save your favourites, follow your orders and discover something for
            every part of your day.
          </p>
          <div className="action-row">
            <ShieldCheck />
            <span>Email-verified account access</span>
          </div>
          <Link href="/products">Explore the collection ↗</Link>
        </div>
        <form className="form-card" onSubmit={submit} key={step}>
          <Suspense fallback={null}><PasswordNotice /></Suspense>
          <h2>
            {step === "verify" ? (
              <>
                <MailCheck size={30} /> Verify your email
              </>
            ) : step === "register" ? (
              "Create your account"
            ) : (
              "Sign in to your account"
            )}
          </h2>
          {error && (
            <p role="alert" className="notice error">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="notice">
              {notice}
            </p>
          )}
          {step === "verify" ? (
            <>
              <p className="otp-destination">
                Enter the 6-digit code sent to <strong>{email}</strong>.
              </p>
              <label>
                Verification code
                <input
                  className="otp-input"
                  name="code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  minLength={6}
                  maxLength={6}
                  required
                  autoFocus
                  placeholder="000000"
                />
              </label>
              <small>
                Valid for 10 minutes. After 5 incorrect attempts, request a new
                code.
              </small>
            </>
          ) : (
            <>
              {step === "register" && (
                <label>
                  Your name
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    minLength={2}
                    maxLength={80}
                  />
                </label>
              )}
              <label>
                Email address
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={
                    step === "register" ? "new-password" : "current-password"
                  }
                  required
                  minLength={8}
                  maxLength={72}
                />
              </label>
              {step === "register" && (
                <small>
                  Use at least 8 characters. We’ll send an email code before
                  activating your account.
                </small>
              )}
            </>
          )}
          <button className="primary-button" disabled={busy}>
            {busy
              ? "Please wait…"
              : step === "verify"
                ? "Verify & continue"
                : step === "register"
                  ? "Send verification code"
                  : "Sign in"}
          </button>
          {step === "verify" ? (
            <>
              <button
                className="secondary-button"
                type="button"
                disabled={busy || wait > 0}
                onClick={resend}
              >
                {wait > 0 ? `Resend in ${wait}s` : "Resend verification code"}
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setStep("register");
                  setError("");
                  setNotice("");
                }}
              >
                Use a different email / start again
              </button>
            </>
          ) : (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setStep(step === "login" ? "register" : "login");
                setError("");
                setNotice("");
              }}
            >
              {step === "register"
                ? "Already verified? Sign in"
                : "New here? Create an account"}
            </button>
          )}
        </form>
      </div>
    </ShopShell>
  );
}
