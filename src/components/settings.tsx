"use client";
import { useState } from "react";
import { Download, LogOut } from "lucide-react";
import { currencies, csv, type Data, type Entity } from "@/lib/domain";
import { saveSettings, logout } from "@/app/actions";
export default function Settings({
  data,
  demo,
  theme,
  onTheme,
  onSaved,
  notify,
}: {
  data: Data;
  demo: boolean;
  theme: string;
  onTheme: (theme: string) => void;
  onSaved: (values: Record<string, string>) => void;
  notify: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const values = Object.fromEntries(new FormData(e.currentTarget)) as Record<
      string,
      string
    >;
    values.theme = theme;
    try {
      if (!demo) {
        const result = await saveSettings(values);
        if (result.error) throw new Error(result.error);
        notify(result.message || "Saved.");
      } else notify("Sample settings updated.");
      onSaved(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  function download(entity: Entity) {
    const rows = data[entity];
    if (!rows.length) {
      notify("There are no records to export yet.");
      return;
    }
    const url = URL.createObjectURL(
      new Blob([csv(rows)], { type: "text/csv;charset=utf-8;" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `frame-${entity}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify("CSV exported.");
  }
  return (
    <div className="settings-layout">
      <form onSubmit={submit}>
        <section className="panel settings-section">
          <div>
            <h2>Profile</h2>
            <p className="muted">The person behind the pixels.</p>
          </div>
          <div className="form-grid">
            <label>
              Name
              <input
                name="name"
                required
                maxLength={200}
                defaultValue={String(data.profile.name)}
              />
            </label>
            <label>
              Username
              <input
                name="username"
                required
                pattern="[a-z0-9_]{3,30}"
                defaultValue={String(data.profile.username)}
              />
            </label>
            <label className="wide">
              Email
              <input
                name="email"
                type="email"
                required
                defaultValue={data.email}
              />
            </label>
          </div>
        </section>
        <section className="panel settings-section">
          <div>
            <h2>Business</h2>
            <p className="muted">Useful defaults for your next project.</p>
          </div>
          <div className="form-grid">
            <label className="wide">
              Business name
              <input
                name="business_name"
                maxLength={200}
                defaultValue={String(data.settings.business_name)}
              />
            </label>
            <label>
              Default currency
              <select
                name="default_currency"
                defaultValue={String(data.settings.default_currency)}
              >
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Default thumbnail price
              <input
                type="number"
                name="default_price"
                min="0"
                step="0.01"
                required
                defaultValue={Number(data.settings.default_price)}
              />
            </label>
          </div>
        </section>
        <section className="panel settings-section">
          <div>
            <h2>Appearance</h2>
            <p className="muted">Make yourself comfortable.</p>
          </div>
          <div className="theme-segments">
            {["System", "Light", "Dark"].map((t) => (
              <button
                type="button"
                aria-pressed={theme === t}
                className={theme === t ? "selected" : ""}
                key={t}
                onClick={() => onTheme(t)}
              >
                <span className={`theme-preview ${t.toLowerCase()}`}>
                  <i />
                  <i />
                  <i />
                </span>
                {t}
              </button>
            ))}
          </div>
        </section>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </button>
      </form>
      <div>
        <section className="panel settings-aside">
          <h2>Your data</h2>
          <p className="muted">
            Take your records with you. Exports include archived items.
          </p>
          {(["clients", "projects", "payments"] as const).map((e) => (
            <button
              className="export-button"
              key={e}
              onClick={() => download(e)}
            >
              <Download size={17} />
              Export {e}
              <span>CSV</span>
            </button>
          ))}
        </section>
        <section className="panel settings-aside">
          <h2>Account</h2>
          <p className="muted">Signed in as {data.email}</p>
          <button
            className="secondary"
            onClick={() =>
              demo ? notify("You’re exploring the sample workspace.") : logout()
            }
          >
            <LogOut size={16} />
            Log out
          </button>
        </section>
      </div>
    </div>
  );
}
