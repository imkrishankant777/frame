"use client";
import { useState } from "react";
import Link from "next/link";
import { Frame, ArrowUpRight, LoaderCircle } from "lucide-react";
import { authenticate } from "@/app/actions";
export default function AuthForm({
  mode,
  configured,
  initialError = "",
  initialSuccess = "",
}: {
  mode: string;
  configured: boolean;
  initialError?: string;
  initialSuccess?: string;
}) {
  const [error, setError] = useState(initialError);
  const [success, setSuccess] = useState(initialSuccess);
  const [busy, setBusy] = useState(false);
  const signup = mode === "signup",
    forgot = mode === "forgot-password",
    reset = mode === "reset-password";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const values = Object.fromEntries(
        new FormData(event.currentTarget),
      ) as Record<string, string>;
      if (reset && values.password !== values.confirm) {
        setError("Your passwords don’t match.");
        return;
      }
      const result = await authenticate(mode, values);
      if (result?.error) setError(result.error);
      if (result?.success) setSuccess(result.success);
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <aside className="auth-story">
        <Link href="/" className="brand">
          <span className="brand-icon">
            <Frame size={23} />
          </span>
          frame<span className="brand-period">.</span>
        </Link>
        <div>
          <span className="eyebrow">A LITTLE MORE SPACE TO CREATE</span>
          <h1>
            Your craft.
            <br />
            Your clients.
            <br />
            All in frame.
          </h1>
          <p>
            From the first idea to the final thumbnail.
            <br />A calmer way to run your design business.
          </p>
          <div className="auth-workflow">
            <span>Design</span>
            <i />
            <span>Refine</span>
            <i />
            <span>Deliver</span>
          </div>
        </div>
        <small>Made for independent thumbnail designers.</small>
      </aside>
      <main className="auth-main">
        <div className="auth-card">
          <div className="mobile-brand">
            <Frame /> frame.
          </div>
          <span className="eyebrow">YOUR CREATIVE WORKSPACE</span>
          <h2>
            {signup
              ? "Make room for your best work."
              : forgot
                ? "Let’s get you back in."
                : reset
                  ? "A fresh start."
                  : "Welcome back."}
          </h2>
          <p className="muted">
            {signup
              ? "Create your Frame account."
              : forgot
                ? "We’ll email you a link to reset your password."
                : reset
                  ? "Choose a new password for your account."
                  : "Sign in to pick up where you left off."}
          </p>
          {!configured && (
            <div className="setup-note">
              <strong>Your workspace is ready to connect.</strong>
              <p>
                Add your Supabase environment variables and run the included
                migration to enable accounts and permanent storage.
              </p>
              <Link href="/preview">
                Explore the sample workspace <ArrowUpRight size={15} />
              </Link>
            </div>
          )}
          <form onSubmit={submit} className="auth-form">
            {signup && (
              <>
                <label>
                  Name
                  <input
                    name="name"
                    autoComplete="name"
                    required
                    maxLength={200}
                    placeholder="Your name"
                  />
                </label>
                <label>
                  Username
                  <input
                    name="username"
                    autoComplete="username"
                    required
                    pattern="[a-z0-9_]{3,30}"
                    title="3–30 lowercase letters, numbers or underscores"
                    placeholder="your_studio"
                  />
                </label>
              </>
            )}
            {!reset && (
              <label>
                {signup || forgot ? "Email" : "Username or email"}
                <input
                  name={signup || forgot ? "email" : "identifier"}
                  type={signup || forgot ? "email" : "text"}
                  autoComplete={signup || forgot ? "email" : "username"}
                  required
                  placeholder={
                    signup || forgot
                      ? "you@studio.com"
                      : "you@studio.com or username"
                  }
                />
              </label>
            )}
            {!forgot && (
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={
                    signup || reset ? "new-password" : "current-password"
                  }
                  minLength={signup || reset ? 10 : 1}
                  maxLength={128}
                  required
                  placeholder={
                    signup || reset
                      ? "At least 10 characters"
                      : "Enter your password"
                  }
                />
              </label>
            )}
            {reset && (
              <label>
                Confirm password
                <input
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  required
                />
              </label>
            )}
            {mode === "login" && (
              <Link className="forgot" href="/forgot-password">
                Forgot password?
              </Link>
            )}
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            {success && (
              <p className="form-success" role="status">
                {success}
              </p>
            )}
            <button className="primary" disabled={busy || !configured}>
              {busy ? <LoaderCircle className="spin" size={17} /> : null}
              {signup
                ? "Create account"
                : forgot
                  ? "Send reset link"
                  : reset
                    ? "Save new password"
                    : "Sign in"}
            </button>
          </form>
          <p className="auth-switch">
            {signup
              ? "Already have an account? "
              : mode === "login"
                ? "New to Frame? "
                : ""}
            <Link href={mode === "login" ? "/signup" : "/login"}>
              {mode === "login" ? "Create an account" : "Sign in"}
            </Link>
          </p>
        </div>
        <small className="auth-foot">A focused workspace. A clear mind.</small>
      </main>
    </div>
  );
}
