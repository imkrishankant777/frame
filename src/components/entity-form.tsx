"use client";
import { useState } from "react";
import { LoaderCircle, Upload } from "lucide-react";
import {
  type Data,
  type Entity,
  type Row,
  currencies,
  clientStatuses,
  projectStatuses,
  revisionStatuses,
  versionStatuses,
  todayKey,
} from "@/lib/domain";
import { browserClient } from "@/lib/supabase/browser";
import { saveEntity } from "@/app/actions";
type Field = {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
  wide?: boolean;
  placeholder?: string;
};
const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value }));
export default function EntityForm({
  entity,
  row,
  project,
  data,
  demo,
  onSaved,
  onCancel,
}: {
  entity: Entity;
  row?: Row;
  project?: Row;
  data: Data;
  demo: boolean;
  onSaved: (row: Row) => void;
  onCancel: () => void;
}) {
  const defaults: Record<string, string | number | null> = {
    name: "",
    company: "",
    email: "",
    phone: "",
    country: "",
    default_price: data.settings.default_price,
    currency: data.settings.default_currency,
    status:
      entity === "clients"
        ? "Active"
        : entity === "projects"
          ? "Idea"
          : entity === "payments"
            ? "Pending"
            : entity === "revisions"
              ? "Requested"
              : "Working",
    notes: "",
    client_id: project?.client_id || "",
    project_id: project?.id || "",
    video_title: "",
    thumbnail_text: "",
    deadline: "",
    price: data.settings.default_price,
    priority: "Normal",
    drive_link: "",
    amount: project?.price || data.settings.default_price,
    payment_method: "",
    due_date: "",
    paid_date: "",
    version_id: "",
    feedback: "",
    ...row,
  };
  if (project && !row) defaults.currency = project.currency;
  const [values, setValues] = useState(defaults);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clients = data.clients
    .filter((c) => !c.archived_at || c.id === values.client_id)
    .map((c) => ({ value: c.id, label: String(c.name) }));
  const projects = data.projects
    .filter(
      (p) =>
        (!values.client_id || p.client_id === values.client_id) &&
        (!p.archived_at || p.id === values.project_id),
    )
    .map((p) => ({ value: p.id, label: String(p.video_title) }));
  let fields: Field[] = [];
  if (entity === "clients")
    fields = [
      { key: "name", label: "Client name", required: true },
      { key: "company", label: "Company / YouTube channel" },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "WhatsApp / phone", type: "tel" },
      { key: "country", label: "Country" },
      { key: "status", label: "Status", options: options(clientStatuses) },
      {
        key: "default_price",
        label: "Default thumbnail price",
        type: "number",
        required: true,
      },
      { key: "currency", label: "Currency", options: options(currencies) },
      { key: "notes", label: "Notes", type: "textarea", wide: true },
    ];
  if (entity === "projects")
    fields = [
      { key: "client_id", label: "Client", options: clients, required: true },
      { key: "name", label: "Project name", required: true },
      { key: "video_title", label: "Video title", required: true, wide: true },
      { key: "thumbnail_text", label: "Thumbnail text", wide: true },
      { key: "deadline", label: "Deadline", type: "date" },
      { key: "status", label: "Status", options: options(projectStatuses) },
      { key: "price", label: "Price", type: "number", required: true },
      { key: "currency", label: "Currency", options: options(currencies) },
      {
        key: "priority",
        label: "Priority",
        options: options(["Normal", "High"]),
      },
      {
        key: "drive_link",
        label: "Drive / source-file link",
        type: "url",
        placeholder: "https://",
      },
      { key: "notes", label: "Notes", type: "textarea", wide: true },
    ];
  if (entity === "payments")
    fields = [
      { key: "client_id", label: "Client", options: clients, required: true },
      {
        key: "project_id",
        label: "Project",
        options: projects,
        required: true,
      },
      { key: "amount", label: "Amount", type: "number", required: true },
      { key: "currency", label: "Currency", options: options(currencies) },
      {
        key: "status",
        label: "Status",
        options: options(["Pending", "Paid", "Overdue"]),
      },
      {
        key: "payment_method",
        label: "Payment method",
        placeholder: "e.g. Bank transfer",
      },
      { key: "due_date", label: "Due date", type: "date" },
      {
        key: "paid_date",
        label: "Paid date",
        type: "date",
        required: values.status === "Paid",
      },
      { key: "notes", label: "Notes", type: "textarea", wide: true },
    ];
  if (entity === "thumbnail_versions")
    fields = [
      {
        key: "status",
        label: "Status",
        options: options(versionStatuses.filter((s) => s !== "Final")),
      },
      { key: "notes", label: "Version notes", type: "textarea", wide: true },
    ];
  if (entity === "revisions")
    fields = [
      {
        key: "feedback",
        label: "Client feedback",
        type: "textarea",
        wide: true,
        required: true,
      },
      {
        key: "version_id",
        label: "Related version",
        options: data.thumbnail_versions
          .filter((v) => v.project_id === project?.id)
          .map((v) => ({ value: v.id, label: `Version ${v.version_number}` })),
      },
      { key: "due_date", label: "Due date", type: "date" },
      { key: "status", label: "Status", options: options(revisionStatuses) },
    ];
  function change(key: string, value: string) {
    setValues((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "client_id" && !row) {
        const c = data.clients.find((c) => c.id === value);
        if (c) {
          next.currency = c.currency;
          next.price = c.default_price;
          next.amount = c.default_price;
        }
        if (entity === "payments") next.project_id = "";
      }
      if (key === "project_id") {
        const p = data.projects.find((p) => p.id === value);
        if (p) {
          next.client_id = p.client_id;
          next.amount = p.price;
          next.currency = p.currency;
        }
      }
      if (key === "status" && value === "Paid" && !prev.paid_date)
        next.paid_date = todayKey();
      return next;
    });
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    let uploaded = "";
    try {
      const payload = { ...values };
      if (entity === "thumbnail_versions") {
        if (!file) throw new Error("Choose a preview image.");
        if (file.size > 5 * 1024 * 1024)
          throw new Error("Use an image smaller than 5 MB.");
        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
          throw new Error("Choose a JPG, PNG, or WebP image.");
        if (demo) payload.image_path = URL.createObjectURL(file);
        else {
          const supabase = browserClient();
          uploaded = `${data.profile.user_id}/${project!.id}/${crypto.randomUUID()}.${file.type.split("/")[1]}`;
          const { error } = await supabase.storage
            .from("thumbnails")
            .upload(uploaded, file, { contentType: file.type, upsert: false });
          if (error)
            throw new Error(
              "Image upload failed. Check your connection and storage setup.",
            );
          payload.image_path = uploaded;
        }
      }
      if (demo) {
        const now = new Date().toISOString();
        const newRow = {
          ...payload,
          id: row?.id || crypto.randomUUID(),
          user_id: "preview",
          created_at: row?.created_at || now,
          updated_at: now,
        } as Row;
        if (entity === "thumbnail_versions")
          newRow.version_number =
            data.thumbnail_versions.filter((v) => v.project_id === project?.id)
              .length + 1;
        if (entity === "revisions")
          newRow.revision_number =
            data.revisions.filter((r) => r.project_id === project?.id).length +
            1;
        if (entity === "projects")
          newRow.completed_at = payload.status === "Completed" ? now : null;
        onSaved(newRow);
      } else {
        const result = await saveEntity(entity, payload, row?.id);
        if (result.error) throw new Error(result.error);
        onSaved(result.data as Row);
      }
    } catch (err) {
      if (uploaded)
        await browserClient().storage.from("thumbnails").remove([uploaded]);
      setError(err instanceof Error ? err.message : "Unable to save.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <div className="form-grid">
        {entity === "thumbnail_versions" && (
          <label className="upload-zone wide">
            <Upload size={25} />
            <strong>{file ? file.name : "Choose a thumbnail"}</strong>
            <span>JPG, PNG or WebP · up to 5 MB</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              required
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
        )}
        {fields.map((f) => (
          <label key={f.key} className={f.wide ? "wide" : ""}>
            {f.label}
            {f.required && <span className="required"> *</span>}
            {f.options ? (
              <select
                name={f.key}
                value={String(values[f.key] || "")}
                required={f.required}
                onChange={(e) => change(f.key, e.target.value)}
              >
                {(!f.required || !values[f.key]) && (
                  <option value="">{f.required ? "Choose…" : "None"}</option>
                )}
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            ) : f.type === "textarea" ? (
              <textarea
                name={f.key}
                rows={3}
                maxLength={10000}
                required={f.required}
                value={String(values[f.key] || "")}
                onChange={(e) => change(f.key, e.target.value)}
              />
            ) : (
              <input
                name={f.key}
                type={f.type || "text"}
                min={f.type === "number" ? 0 : undefined}
                max={f.type === "number" ? 999999999 : undefined}
                step={f.type === "number" ? "0.01" : undefined}
                maxLength={f.type ? undefined : 200}
                required={f.required}
                value={values[f.key] ?? ""}
                placeholder={f.placeholder}
                onChange={(e) => change(f.key, e.target.value)}
              />
            )}
          </label>
        ))}
      </div>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      <footer className="form-footer">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </button>
        <button className="primary" disabled={busy}>
          {busy && <LoaderCircle size={16} className="spin" />}
          {busy
            ? "Saving…"
            : row
              ? "Save changes"
              : entity === "thumbnail_versions"
                ? "Upload version"
                : entity === "revisions"
                  ? "Add revision"
                  : "Create " + entity.slice(0, -1)}
        </button>
      </footer>
    </form>
  );
}
