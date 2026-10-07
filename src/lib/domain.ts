export const currencies = ["USD", "INR", "GBP", "EUR", "AED"] as const;
export const clientStatuses = [
  "Active",
  "Trial",
  "Paused",
  "Completed",
] as const;
export const projectStatuses = [
  "Idea",
  "Designing",
  "Sent",
  "Revision",
  "Approved",
  "Completed",
] as const;
export const versionStatuses = [
  "Working",
  "Sent",
  "Selected",
  "Rejected",
  "Final",
] as const;
export const revisionStatuses = [
  "Requested",
  "Working",
  "Sent",
  "Approved",
] as const;
export type Currency = (typeof currencies)[number];
export type Row = {
  id: string;
  user_id: string;
  created_at: string;
  updated_at: string;
  [key: string]: string | number | null;
};
export type Data = {
  clients: Row[];
  projects: Row[];
  thumbnail_versions: Row[];
  revisions: Row[];
  payments: Row[];
  profile: Row;
  settings: Row;
  email: string;
};
export type Entity =
  "clients" | "projects" | "payments" | "thumbnail_versions" | "revisions";
export function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function money(
  amount: number | string | null,
  currency: string | number | null = "USD",
) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: String(currency || "USD"),
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}
export function dateLabel(value: string | number | null) {
  if (!value) return "No deadline";
  const raw = String(value);
  return new Date(raw.length > 10 ? raw : raw + "T12:00:00").toLocaleDateString(
    "en-US",
    { month: "short", day: "numeric", year: "numeric" },
  );
}
export function effectivePaymentStatus(row: Row, today = todayKey()) {
  return row.status === "Paid"
    ? "Paid"
    : row.due_date && String(row.due_date) < today
      ? "Overdue"
      : row.status === "Overdue"
        ? "Overdue"
        : "Pending";
}
export function totalsByCurrency(rows: Row[], field = "amount") {
  return rows.reduce<Record<string, number>>((totals, row) => {
    const currency = String(row.currency);
    totals[currency] = (totals[currency] || 0) + Number(row[field] || 0);
    return totals;
  }, {});
}
export function csv(rows: Row[]) {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]);
  const escape = (value: unknown) => {
    let text = String(value ?? "");
    if (/^\s*[=+\-@]|^[\t\r\n]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    "\uFEFF" +
    [
      keys.map(escape).join(","),
      ...rows.map((row) => keys.map((key) => escape(row[key])).join(",")),
    ].join("\r\n")
  );
}
export function activeProject(row: Row) {
  return !row.archived_at && row.status !== "Completed";
}
