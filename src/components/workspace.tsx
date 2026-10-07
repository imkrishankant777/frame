"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useContext,
  useEffect,
  useState,
  useTransition,
  useSyncExternalStore,
  type Dispatch,
  type SetStateAction,
} from "react";
import {
  Frame,
  LayoutDashboard,
  Users,
  Layers,
  CreditCard,
  Settings2,
  Search,
  Plus,
  ChevronRight,
  ChevronLeft,
  MoreHorizontal,
  Sun,
  Moon,
  Monitor,
  Check,
  Clock3,
  ArrowUpRight,
  Archive,
  Pencil,
  ImageIcon,
  CalendarDays,
  CircleCheck,
  X,
  Flag,
  FolderOpen,
} from "lucide-react";
import {
  type Data,
  type Row,
  type Entity,
  money,
  dateLabel,
  todayKey,
  totalsByCurrency,
  activeProject,
  effectivePaymentStatus,
  clientStatuses,
  projectStatuses,
  revisionStatuses,
  versionStatuses,
} from "@/lib/domain";
import { quickAction, setTheme as persistTheme } from "@/app/actions";
import Modal from "./modal";
import EntityForm from "./entity-form";
import Thumbnail from "./thumbnail";
import Settings from "./settings";
import { PreviewContext } from "./preview-provider";
import Loading from "@/app/loading";

type WorkspaceProps = {
  initial: Data;
  page: string;
  id?: string;
  demo?: boolean;
};
const subscribeToHydration = () => () => {};
// Personal deadlines and greetings use the browser's calendar/timezone.
// A short skeleton avoids server/client timezone differences during hydration.
export default function Workspace(props: WorkspaceProps) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false,
  );
  return hydrated ? <WorkspaceContent {...props} /> : <Loading />;
}

const nav = [
  {
    key: "dashboard",
    label: "Dashboard",
    mobile: "Home",
    icon: LayoutDashboard,
  },
  { key: "clients", label: "Clients", mobile: "Clients", icon: Users },
  { key: "projects", label: "Projects", mobile: "Projects", icon: Layers },
  { key: "payments", label: "Payments", mobile: "Payments", icon: CreditCard },
  { key: "settings", label: "Settings", mobile: "More", icon: Settings2 },
];
const singular = {
  clients: "client",
  projects: "project",
  payments: "payment",
  thumbnail_versions: "version",
  revisions: "revision",
};
function Badge({ status }: { status: unknown }) {
  return (
    <span className={`badge status-${String(status).toLowerCase()}`}>
      <i />
      {String(status)}
    </span>
  );
}
function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="empty">
      <FolderOpen size={28} />
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
function Initials({ name }: { name: unknown }) {
  return (
    <span className="avatar">
      {String(name)
        .split(" ")
        .map((n) => n[0])
        .slice(0, 2)
        .join("")}
    </span>
  );
}
function Totals({ rows, field = "amount" }: { rows: Row[]; field?: string }) {
  const totals = totalsByCurrency(rows, field);
  return (
    <span className="currency-totals">
      {Object.keys(totals).length
        ? Object.entries(totals).map(([currency, amount]) => (
            <span key={currency}>{money(amount, currency)}</span>
          ))
        : "—"}
    </span>
  );
}

function WorkspaceContent({
  initial,
  page,
  id,
  demo = false,
}: {
  initial: Data;
  page: string;
  id?: string;
  demo?: boolean;
}) {
  const router = useRouter();
  const preview = useContext(PreviewContext);
  const data = demo && preview ? preview.data : initial;
  const setData: Dispatch<SetStateAction<Data>> =
    preview?.setData ?? (() => {});
  const [theme, setTheme] = useState(String(data.settings.theme));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [clientFilter, setClientFilter] = useState("All");
  const [sort, setSort] = useState("nearest");
  const [archived, setArchived] = useState(false);
  const [newMenu, setNewMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [editor, setEditor] = useState<{
    entity: Entity;
    row?: Row;
    project?: Row;
  } | null>(null);
  const [confirm, setConfirm] = useState<{
    entity: Entity;
    row: Row;
    action: string;
  } | null>(null);
  const [toast, setToast] = useState("");
  const [working, startTransition] = useTransition();
  const today = todayKey();
  const href = (page: string, id?: string) =>
    (demo ? "/preview" : "") +
      (page === "dashboard" ? "" : `/${page}`) +
      (id ? `/${id}` : "") || "/";
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      (document.documentElement.dataset.theme =
        theme === "Dark" || (theme === "System" && media.matches)
          ? "dark"
          : "light");
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 4500);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "k") {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === "Escape") setNewMenu(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const clientName = (clientId: unknown) =>
    String(data.clients.find((c) => c.id === clientId)?.name || "Client");
  const projectName = (projectId: unknown) =>
    String(
      data.projects.find((p) => p.id === projectId)?.video_title || "Project",
    );
  const active = data.projects.filter(activeProject),
    pending = data.payments.filter(
      (p) => !p.archived_at && p.status !== "Paid",
    );
  const due = active.filter((p) => p.deadline && String(p.deadline) <= today);
  const revisionsDue = data.revisions.filter(
    (r) =>
      r.due_date &&
      String(r.due_date) <= today &&
      r.status !== "Approved" &&
      active.some((p) => p.id === r.project_id),
  );
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const currentProject =
    page === "projects" && id
      ? data.projects.find((p) => p.id === id)
      : undefined;
  const currentClient =
    page === "clients" && id
      ? data.clients.find((c) => c.id === id)
      : undefined;
  const matches = (row: Row, keys: string[]) =>
    keys.some((key) =>
      String(row[key] || "")
        .toLowerCase()
        .includes(query.toLowerCase()),
    );
  async function changeTheme(value: string) {
    setTheme(value);
    if (demo)
      setData((prev) => ({
        ...prev,
        settings: { ...prev.settings, theme: value },
      }));
    if (!demo) {
      try {
        const result = await persistTheme(value);
        if (result?.error) setToast(result.error);
      } catch {
        setToast(
          "Theme changed for this visit. Could not save your preference.",
        );
      }
    }
  }
  function saved(entity: Entity, row: Row) {
    setData((prev) => ({
      ...prev,
      [entity]: prev[entity].some((r) => r.id === row.id)
        ? prev[entity].map((r) => (r.id === row.id ? row : r))
        : [row, ...prev[entity]],
    }));
    setEditor(null);
    setToast(
      demo
        ? "Sample updated. Changes reset when you reload."
        : "Saved to your workspace.",
    );
    if (!demo) router.refresh();
  }
  function act(entity: Entity, row: Row, action: string, value?: string) {
    startTransition(async () => {
      if (demo) {
        setData((prev) => ({
          ...prev,
          [entity]: prev[entity].map((r) => {
            if (
              action === "final" &&
              entity === "thumbnail_versions" &&
              r.project_id === row.project_id
            )
              return {
                ...r,
                status:
                  r.id === row.id
                    ? "Final"
                    : r.status === "Final"
                      ? "Selected"
                      : r.status,
              };
            if (r.id !== row.id) return r;
            return {
              ...r,
              ...(action === "archive" || action === "restore"
                ? {
                    archived_at:
                      action === "archive" ? new Date().toISOString() : null,
                  }
                : action === "paid"
                  ? { status: "Paid", paid_date: today }
                  : { status: value || r.status }),
            };
          }),
        }));
      } else {
        try {
          const result = await quickAction(
            entity,
            row.id,
            action,
            action === "paid" ? today : value,
          );
          if (result.error) {
            setToast(result.error);
            return;
          }
          router.refresh();
        } catch {
          setToast("Unable to update. Please try again.");
          return;
        }
      }
      setConfirm(null);
      setToast(
        action === "final"
          ? "Final version selected."
          : action === "paid"
            ? "Payment marked as paid."
            : action === "archive"
              ? "Archived. Your history is preserved."
              : action === "restore"
                ? "Restored to your workspace."
                : "Updated.",
      );
    });
  }
  function editButton(entity: Entity, row: Row) {
    return (
      <button className="secondary" onClick={() => setEditor({ entity, row })}>
        <Pencil size={15} />
        Edit {singular[entity]}
      </button>
    );
  }
  function archiveButton(entity: Entity, row: Row) {
    return (
      <button
        className="icon-button"
        aria-label={row.archived_at ? "Restore record" : "Archive record"}
        title={row.archived_at ? "Restore" : "Archive"}
        onClick={() =>
          setConfirm({
            entity,
            row,
            action: row.archived_at ? "restore" : "archive",
          })
        }
      >
        <Archive size={17} />
      </button>
    );
  }
  function projectList(rows: Row[], compact = false) {
    return rows.length ? (
      <div className={`project-list ${compact ? "compact" : ""}`}>
        {!compact && (
          <div className="table-head project-grid">
            <span>PROJECT / VIDEO</span>
            <span>CLIENT</span>
            <span>STATUS</span>
            <span>DEADLINE</span>
            <span>PRICE</span>
            <span />
          </div>
        )}
        {rows.map((p) => (
          <Link
            href={href("projects", p.id)}
            className="project-row project-grid"
            key={p.id}
          >
            <div className="project-cell">
              <span className="project-symbol">
                <ImageIcon size={19} />
              </span>
              <div>
                <strong>{String(p.video_title)}</strong>
                <small>
                  {compact ? clientName(p.client_id) : String(p.name)}
                </small>
              </div>
              {p.priority === "High" && (
                <Flag size={14} className="high-priority" />
              )}
            </div>
            <span className="client-col">{clientName(p.client_id)}</span>
            <Badge status={p.status} />
            <span
              className={`date-cell ${p.deadline && String(p.deadline) < today && p.status !== "Completed" ? "late" : ""}`}
            >
              {p.deadline === today ? "Today" : dateLabel(p.deadline)}
            </span>
            <span className="price-cell">{money(p.price, p.currency)}</span>
            <ChevronRight size={16} className="row-chevron" />
          </Link>
        ))}
      </div>
    ) : (
      <Empty
        title="Nothing here yet"
        body="Use + New to add a project, or adjust your filters."
      />
    );
  }
  function paymentList(rows: Row[], compact = false) {
    return rows.length ? (
      <div className={`payment-list ${compact ? "compact" : ""}`}>
        {!compact && (
          <div className="table-head payment-grid">
            <span>CLIENT / PROJECT</span>
            <span>AMOUNT</span>
            <span>STATUS</span>
            <span>DUE DATE</span>
            <span>ACTIONS</span>
          </div>
        )}
        {rows.map((p) => (
          <div className="payment-row payment-grid" key={p.id}>
            <div className="payment-person">
              <Initials name={clientName(p.client_id)} />
              <div>
                <Link href={href("clients", String(p.client_id))}>
                  <strong>{clientName(p.client_id)}</strong>
                </Link>
                <Link
                  className="sub-link"
                  href={href("projects", String(p.project_id))}
                >
                  {projectName(p.project_id)}
                </Link>
              </div>
            </div>
            <strong className="payment-amount">
              {money(p.amount, p.currency)}
            </strong>
            <Badge status={effectivePaymentStatus(p, today)} />
            <span className="date-cell">{dateLabel(p.due_date)}</span>
            <div className="row-actions">
              {p.status !== "Paid" && !p.archived_at && (
                <button
                  className="paid-button"
                  disabled={working}
                  onClick={() => act("payments", p, "paid")}
                >
                  <Check size={15} />
                  <span>Mark paid</span>
                </button>
              )}
              {!compact && (
                <>
                  <button
                    className="icon-button"
                    aria-label="Edit payment"
                    onClick={() => setEditor({ entity: "payments", row: p })}
                  >
                    <Pencil size={16} />
                  </button>
                  {archiveButton("payments", p)}
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    ) : (
      <Empty
        title="All clear"
        body="No payments to show. Add a payment using + New."
      />
    );
  }
  const pageTitle = nav.find((n) => n.key === page)?.label || "Dashboard";
  return (
    <div className="app-shell">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <aside className="sidebar">
        <Link className="brand" href={href("dashboard")}>
          <span className="brand-icon">
            <Frame size={22} />
          </span>
          frame<span className="brand-period">.</span>
        </Link>
        <div className="workspace-label">WORKSPACE</div>
        <nav>
          {nav.map(({ key, label, icon: Icon }) => (
            <Link
              className={page === key ? "active" : ""}
              href={href(key)}
              key={key}
            >
              <Icon size={19} />
              {label}
              {key === "projects" && active.length > 0 && (
                <span className="nav-count">{active.length}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="studio-note">
            <span className="mini-mark">
              <Frame size={17} />
            </span>
            <p>
              A little less admin.
              <br />
              <strong>A little more creating.</strong>
            </p>
          </div>
          <div className="sidebar-themes" aria-label="Appearance">
            {[
              { name: "Light", icon: Sun },
              { name: "Dark", icon: Moon },
              { name: "System", icon: Monitor },
            ].map(({ name, icon: Icon }) => (
              <button
                key={name}
                title={name + " theme"}
                aria-label={name + " theme"}
                aria-pressed={theme === name}
                className={theme === name ? "selected" : ""}
                onClick={() => changeTheme(name)}
              >
                <Icon size={16} />
              </button>
            ))}
          </div>
          <Link className="profile-link" href={href("settings")}>
            <Initials name={data.profile.name} />
            <div>
              <strong>{String(data.profile.name)}</strong>
              <small>
                {String(data.settings.business_name) || "Independent designer"}
              </small>
            </div>
            <MoreHorizontal size={17} />
          </Link>
        </div>
      </aside>
      <div className="workspace-main">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace
            <ChevronRight size={14} />
            <strong>{pageTitle}</strong>
            {id && (
              <>
                <ChevronRight size={14} />
                <span>Details</span>
              </>
            )}
          </div>
          <span className="mobile-page-title">{pageTitle}</span>
          <div className="topbar-actions">
            <button
              className="search-trigger"
              aria-label="Search anything"
              onClick={() => setSearchOpen(true)}
            >
              <Search size={17} />
              <span>Search anything</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className="new-control">
              <button
                className="primary new-button"
                aria-label="New"
                aria-expanded={newMenu}
                onClick={() => setNewMenu(!newMenu)}
              >
                <Plus size={18} />
                <span>New</span>
              </button>
              {newMenu && (
                <>
                  <button
                    aria-label="Close new menu"
                    className="menu-dismiss"
                    onClick={() => setNewMenu(false)}
                  />
                  <div className="new-menu">
                    {(["clients", "projects", "payments"] as Entity[]).map(
                      (entity) => (
                        <button
                          key={entity}
                          onClick={() => {
                            setNewMenu(false);
                            setEditor({
                              entity,
                              project:
                                entity === "payments"
                                  ? currentProject
                                  : undefined,
                            });
                          }}
                        >
                          <Plus size={16} />
                          New {singular[entity]}
                        </button>
                      ),
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        </header>
        {demo && (
          <div className="preview-banner">
            <span>
              <strong>Sample workspace</strong>
              <span className="preview-detail">
                {" "}
                · Explore freely. Changes aren’t saved.
              </span>
            </span>
            <Link href="/login">
              Connect your workspace <ArrowUpRight size={14} />
            </Link>
          </div>
        )}
        <main id="main" className="main-content">
          <div className="page-heading">
            <div>
              {id && (
                <Link className="back-link" href={href(page)}>
                  <ChevronLeft size={14} />
                  All {page}
                </Link>
              )}
              <div className="eyebrow">
                {page === "dashboard"
                  ? new Date().toLocaleDateString("en-US", {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    })
                  : page === "settings"
                    ? "MAKE IT YOURS"
                    : id
                      ? "THE DETAILS"
                      : "YOUR WORKSPACE"}
              </div>
              <h1>
                {page === "dashboard"
                  ? `Good ${new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"}, ${String(data.profile.name).split(" ")[0]}.`
                  : currentProject
                    ? String(currentProject.video_title)
                    : currentClient
                      ? String(currentClient.name)
                      : pageTitle}
              </h1>
              <p className="page-description">
                {page === "dashboard"
                  ? "A clear view of your work. More room for what’s next."
                  : currentProject
                    ? clientName(currentProject.client_id)
                    : currentClient
                      ? String(currentClient.company)
                      : page === "clients"
                        ? "Good relationships. Great work."
                        : page === "projects"
                          ? "From the first idea to the final frame."
                          : page === "payments"
                            ? "Know what’s paid. Keep track of what’s next."
                            : "Your studio, your way."}
              </p>
            </div>
            {page === "dashboard" && (
              <span className="heading-date">
                <CalendarDays size={16} />
                {new Date().toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </span>
            )}
            {currentProject && (
              <div className="heading-actions">
                {editButton("projects", currentProject)}
                {archiveButton("projects", currentProject)}
              </div>
            )}
            {currentClient && (
              <div className="heading-actions">
                {editButton("clients", currentClient)}
                {archiveButton("clients", currentClient)}
              </div>
            )}
          </div>
          {page === "dashboard" && (
            <>
              <div className="metrics">
                <Link href={href("projects")} className="metric">
                  <div>
                    Active projects
                    <Layers size={17} />
                  </div>
                  <strong>{active.length.toString().padStart(2, "0")}</strong>
                  <small>Ideas in motion</small>
                </Link>
                <Link href={href("projects")} className="metric">
                  <div>
                    Due soon
                    <Clock3 size={17} />
                  </div>
                  <strong>
                    {active
                      .filter(
                        (p) =>
                          p.deadline &&
                          String(p.deadline) >= today &&
                          String(p.deadline) <= todayKey(nextWeek),
                      )
                      .length.toString()
                      .padStart(2, "0")}
                  </strong>
                  <small>In the next 7 days</small>
                </Link>
                <Link href={href("payments")} className="metric">
                  <div>
                    Pending payments
                    <CreditCard size={17} />
                  </div>
                  <strong>{pending.length.toString().padStart(2, "0")}</strong>
                  <small>
                    <Totals rows={pending} />
                  </small>
                </Link>
                <Link href={href("projects")} className="metric">
                  <div>
                    Completed this month
                    <CircleCheck size={17} />
                  </div>
                  <strong>
                    {data.projects
                      .filter(
                        (p) =>
                          p.completed_at &&
                          todayKey(new Date(String(p.completed_at))).slice(
                            0,
                            7,
                          ) === today.slice(0, 7),
                      )
                      .length.toString()
                      .padStart(2, "0")}
                  </strong>
                  <small>Good work, delivered</small>
                </Link>
              </div>
              <div className="dashboard-columns">
                <section className="panel today-panel">
                  <div className="section-title">
                    <h2>
                      Today{" "}
                      <span className="count">
                        {due.length + revisionsDue.length}
                      </span>
                    </h2>
                    <span className="eyebrow">YOUR SHORTLIST</span>
                  </div>
                  {due.length + revisionsDue.length === 0 ? (
                    <Empty
                      title="A little breathing room"
                      body="No projects or revisions due today. Your upcoming work is below."
                    />
                  ) : (
                    <div className="today-list">
                      {revisionsDue.map((r) => (
                        <Link
                          key={r.id}
                          href={href("projects", String(r.project_id))}
                          className="today-item"
                        >
                          <span className="task-icon">
                            <Pencil size={18} />
                          </span>
                          <div>
                            <strong>
                              Revision {r.revision_number} ·{" "}
                              {projectName(r.project_id)}
                            </strong>
                            <small>{String(r.feedback)}</small>
                          </div>
                          <span className="due-label">
                            {String(r.due_date) < today ? "Overdue" : "Today"}
                          </span>
                        </Link>
                      ))}
                      {due.map((p) => (
                        <Link
                          key={p.id}
                          href={href("projects", p.id)}
                          className="today-item"
                        >
                          <span className="task-icon">
                            <ImageIcon size={18} />
                          </span>
                          <div>
                            <strong>{String(p.video_title)}</strong>
                            <small>
                              {clientName(p.client_id)} · {String(p.status)}
                            </small>
                          </div>
                          <span
                            className={`due-label ${String(p.deadline) < today ? "late" : ""}`}
                          >
                            {String(p.deadline) < today ? "Overdue" : "Today"}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </section>
                <section className="focus-note">
                  <span className="eyebrow">IN YOUR CORNER</span>
                  <Frame size={29} strokeWidth={1.2} />
                  <h2>
                    Space for the
                    <br />
                    work you love.
                  </h2>
                  <p>
                    The details are here.
                    <br />
                    The next great idea is yours.
                  </p>
                  <span className="focus-line" />
                </section>
              </div>
              <section className="panel">
                <div className="section-title">
                  <h2>Recent projects</h2>
                  <Link href={href("projects")}>
                    View all projects <ChevronRight size={15} />
                  </Link>
                </div>
                {projectList(active.slice(0, 5), true)}
              </section>
              <section className="panel">
                <div className="section-title">
                  <h2>
                    Pending payments{" "}
                    <span className="count">{pending.length}</span>
                  </h2>
                  <Link href={href("payments")}>
                    View all payments <ChevronRight size={15} />
                  </Link>
                </div>
                {paymentList(pending.slice(0, 4), true)}
              </section>
              <p className="workspace-footer">
                <Frame size={13} /> One workspace. Everything in frame.
              </p>
            </>
          )}
          {page === "clients" && !id && (
            <>
              <div className="filters">
                <label className="filter-search">
                  <Search size={17} />
                  <input
                    aria-label="Search clients"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search clients…"
                  />
                </label>
                <select
                  aria-label="Client status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {["All", ...clientStatuses].map((s) => (
                    <option key={s} value={s}>
                      {s === "All" ? "All statuses" : s}
                    </option>
                  ))}
                </select>
                <button
                  className={`filter-button ${archived ? "selected" : ""}`}
                  onClick={() => setArchived(!archived)}
                >
                  <Archive size={15} />
                  {archived ? "Archived" : "Show archived"}
                </button>
              </div>
              <section className="panel">
                {data.clients.filter(
                  (c) =>
                    Boolean(c.archived_at) === archived &&
                    (status === "All" || c.status === status) &&
                    matches(c, ["name", "company", "email"]),
                ).length ? (
                  <div className="client-list">
                    <div className="table-head client-grid">
                      <span>CLIENT / CHANNEL</span>
                      <span>STATUS</span>
                      <span>DEFAULT PRICE</span>
                      <span>CONTACT</span>
                      <span />
                    </div>
                    {data.clients
                      .filter(
                        (c) =>
                          Boolean(c.archived_at) === archived &&
                          (status === "All" || c.status === status) &&
                          matches(c, ["name", "company", "email"]),
                      )
                      .map((c) => (
                        <Link
                          href={href("clients", c.id)}
                          className="client-row client-grid"
                          key={c.id}
                        >
                          <div className="client-identity">
                            <Initials name={c.name} />
                            <div>
                              <strong>{String(c.name)}</strong>
                              <small>
                                {String(c.company) || "Independent creator"}
                              </small>
                            </div>
                          </div>
                          <Badge status={c.status} />
                          <span>{money(c.default_price, c.currency)}</span>
                          <span className="client-email">
                            {String(c.email) || "No email added"}
                          </span>
                          <ChevronRight size={16} />
                        </Link>
                      ))}
                  </div>
                ) : (
                  <Empty
                    title={
                      archived
                        ? "No archived clients"
                        : "Your next collaboration starts here"
                    }
                    body="Use + New to add a client, or try a different search."
                  />
                )}
              </section>
            </>
          )}
          {page === "projects" && !id && (
            <>
              <div className="filters">
                <label className="filter-search">
                  <Search size={17} />
                  <input
                    aria-label="Search projects"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search projects…"
                  />
                </label>
                <select
                  aria-label="Project status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {["All", ...projectStatuses].map((s) => (
                    <option value={s} key={s}>
                      {s === "All" ? "All statuses" : s}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by client"
                  value={clientFilter}
                  onChange={(e) => setClientFilter(e.target.value)}
                >
                  <option value="All">All clients</option>
                  {data.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {String(c.name)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Sort by deadline"
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                >
                  <option value="nearest">Deadline: nearest</option>
                  <option value="latest">Deadline: latest</option>
                </select>
                <button
                  className={`filter-button ${archived ? "selected" : ""}`}
                  onClick={() => setArchived(!archived)}
                >
                  <Archive size={15} />
                  {archived ? "Archived" : "Show archived"}
                </button>
              </div>
              <section className="panel">
                {projectList(
                  data.projects
                    .filter(
                      (p) =>
                        Boolean(p.archived_at) === archived &&
                        (status === "All" || p.status === status) &&
                        (clientFilter === "All" ||
                          p.client_id === clientFilter) &&
                        matches(p, ["name", "video_title", "thumbnail_text"]),
                    )
                    .sort((a, b) =>
                      !a.deadline
                        ? 1
                        : !b.deadline
                          ? -1
                          : String(a.deadline).localeCompare(
                              String(b.deadline),
                            ) * (sort === "nearest" ? 1 : -1),
                    ),
                )}
              </section>
            </>
          )}
          {page === "payments" && (
            <>
              <div className="payment-summary">
                <div>
                  <span className="eyebrow">AWAITING PAYMENT</span>
                  <strong>
                    <Totals rows={pending} />
                  </strong>
                </div>
                <div>
                  <span className="eyebrow">OVERDUE</span>
                  <strong>
                    <Totals
                      rows={pending.filter(
                        (p) => effectivePaymentStatus(p, today) === "Overdue",
                      )}
                    />
                  </strong>
                </div>
                <div>
                  <span className="eyebrow">PAID THIS MONTH</span>
                  <strong>
                    <Totals
                      rows={data.payments.filter(
                        (p) =>
                          p.status === "Paid" &&
                          String(p.paid_date).slice(0, 7) === today.slice(0, 7),
                      )}
                    />
                  </strong>
                </div>
              </div>
              <div className="filters">
                <label className="filter-search">
                  <Search size={17} />
                  <input
                    aria-label="Search payments"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search client or project…"
                  />
                </label>
                <select
                  aria-label="Payment status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {["All", "Pending", "Paid", "Overdue"].map((s) => (
                    <option key={s} value={s}>
                      {s === "All" ? "All statuses" : s}
                    </option>
                  ))}
                </select>
                <button
                  className={`filter-button ${archived ? "selected" : ""}`}
                  onClick={() => setArchived(!archived)}
                >
                  <Archive size={15} />
                  {archived ? "Archived" : "Show archived"}
                </button>
              </div>
              <section className="panel">
                {paymentList(
                  data.payments.filter(
                    (p) =>
                      Boolean(p.archived_at) === archived &&
                      (status === "All" ||
                        effectivePaymentStatus(p, today) === status) &&
                      (
                        clientName(p.client_id) +
                        " " +
                        projectName(p.project_id)
                      )
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                  ),
                )}
              </section>
              <p className="muted fine-print">
                Each currency is shown separately. Frame doesn’t convert
                exchange rates.
              </p>
            </>
          )}
          {currentClient && (
            <>
              <div className="detail-meta">
                <Badge status={currentClient.status} />
                <span>Client since {dateLabel(currentClient.created_at)}</span>
                {currentClient.archived_at && (
                  <span className="late">Archived</span>
                )}
              </div>
              <div className="metrics client-metrics">
                <div className="metric">
                  <div>Active projects</div>
                  <strong>
                    {
                      data.projects.filter(
                        (p) => p.client_id === id && activeProject(p),
                      ).length
                    }
                  </strong>
                </div>
                <div className="metric">
                  <div>Completed projects</div>
                  <strong>
                    {
                      data.projects.filter(
                        (p) => p.client_id === id && p.status === "Completed",
                      ).length
                    }
                  </strong>
                </div>
                <div className="metric">
                  <div>Pending payment</div>
                  <strong>
                    <Totals rows={pending.filter((p) => p.client_id === id)} />
                  </strong>
                </div>
                <div className="metric">
                  <div>Total earned</div>
                  <strong>
                    <Totals
                      rows={data.payments.filter(
                        (p) => p.client_id === id && p.status === "Paid",
                      )}
                    />
                  </strong>
                </div>
              </div>
              <div className="detail-columns">
                <section className="panel detail-section">
                  <h2>Contact & details</h2>
                  <dl>
                    <div>
                      <dt>Email</dt>
                      <dd>
                        {currentClient.email ? (
                          <a href={"mailto:" + currentClient.email}>
                            {String(currentClient.email)}
                          </a>
                        ) : (
                          "Not added"
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt>WhatsApp / phone</dt>
                      <dd>{String(currentClient.phone) || "Not added"}</dd>
                    </div>
                    <div>
                      <dt>Country</dt>
                      <dd>{String(currentClient.country) || "Not added"}</dd>
                    </div>
                    <div>
                      <dt>Default price</dt>
                      <dd>
                        {money(
                          currentClient.default_price,
                          currentClient.currency,
                        )}
                      </dd>
                    </div>
                  </dl>
                </section>
                <section className="panel detail-section">
                  <h2>Notes</h2>
                  <p className="preserve muted">
                    {String(currentClient.notes) || "No notes added."}
                  </p>
                </section>
              </div>
              <section className="panel">
                <div className="section-title">
                  <h2>Client projects</h2>
                  <span className="muted">Includes archived work</span>
                </div>
                {projectList(data.projects.filter((p) => p.client_id === id))}
              </section>
            </>
          )}
          {currentProject && (
            <>
              <div className="detail-meta">
                <Badge status={currentProject.status} />
                <span>
                  <CalendarDays size={15} />
                  {dateLabel(currentProject.deadline)}
                </span>
                <strong>
                  {money(currentProject.price, currentProject.currency)}
                </strong>
                {currentProject.priority === "High" && (
                  <span>
                    <Flag size={14} />
                    High priority
                  </span>
                )}
                {currentProject.archived_at && (
                  <span className="late">Archived</span>
                )}
              </div>
              <div className="project-detail-grid">
                <div>
                  <section className="panel detail-section">
                    <h2>Overview</h2>
                    <dl className="overview-grid">
                      <div>
                        <dt>Project name</dt>
                        <dd>{String(currentProject.name)}</dd>
                      </div>
                      <div>
                        <dt>Client</dt>
                        <dd>
                          <Link
                            href={href(
                              "clients",
                              String(currentProject.client_id),
                            )}
                          >
                            {clientName(currentProject.client_id)}
                          </Link>
                        </dd>
                      </div>
                      <div>
                        <dt>Thumbnail text</dt>
                        <dd>
                          {String(currentProject.thumbnail_text) ||
                            "Not added yet"}
                        </dd>
                      </div>
                      <div>
                        <dt>Source files</dt>
                        <dd>
                          {currentProject.drive_link ? (
                            <a
                              className="inline-link"
                              target="_blank"
                              rel="noreferrer"
                              href={String(currentProject.drive_link)}
                            >
                              Open Drive link <ArrowUpRight size={14} />
                            </a>
                          ) : (
                            "No link added"
                          )}
                        </dd>
                      </div>
                    </dl>
                  </section>
                  <section className="panel">
                    <div className="section-title">
                      <h2>
                        Thumbnail versions{" "}
                        <span className="count">
                          {
                            data.thumbnail_versions.filter(
                              (v) => v.project_id === id,
                            ).length
                          }
                        </span>
                      </h2>
                      <button
                        className="text-button"
                        onClick={() =>
                          setEditor({
                            entity: "thumbnail_versions",
                            project: currentProject,
                          })
                        }
                      >
                        <Plus size={15} />
                        Add version
                      </button>
                    </div>
                    {data.thumbnail_versions.some(
                      (v) => v.project_id === id,
                    ) ? (
                      <div className="version-grid">
                        {data.thumbnail_versions
                          .filter((v) => v.project_id === id)
                          .sort(
                            (a, b) =>
                              Number(a.version_number) -
                              Number(b.version_number),
                          )
                          .map((v) => (
                            <article
                              key={v.id}
                              className={`version-card ${v.status === "Final" ? "final-version" : ""}`}
                            >
                              <Thumbnail
                                path={String(v.image_path)}
                                demo={demo}
                                alt={`Version ${v.version_number} — ${currentProject.video_title}`}
                              />
                              <div className="version-content">
                                <div className="version-title">
                                  <strong>Version {v.version_number}</strong>
                                  <Badge status={v.status} />
                                </div>
                                <small>{dateLabel(v.created_at)}</small>
                                {v.notes && (
                                  <p className="preserve">{String(v.notes)}</p>
                                )}
                                <div className="version-actions">
                                  <select
                                    aria-label={`Version ${v.version_number} status`}
                                    disabled={working}
                                    value={String(v.status)}
                                    onChange={(e) =>
                                      e.target.value === "Final"
                                        ? act("thumbnail_versions", v, "final")
                                        : act(
                                            "thumbnail_versions",
                                            v,
                                            "status",
                                            e.target.value,
                                          )
                                    }
                                  >
                                    {versionStatuses.map((s) => (
                                      <option key={s}>{s}</option>
                                    ))}
                                  </select>
                                  {v.status !== "Final" && (
                                    <button
                                      className="text-button"
                                      disabled={working}
                                      onClick={() =>
                                        act("thumbnail_versions", v, "final")
                                      }
                                    >
                                      <Check size={15} />
                                      Make final
                                    </button>
                                  )}
                                </div>
                              </div>
                            </article>
                          ))}
                      </div>
                    ) : (
                      <Empty
                        title="Every great thumbnail starts with V1"
                        body="Upload a preview to keep your versions together. Source files can stay in Drive."
                      />
                    )}
                  </section>
                  <section className="panel">
                    <div className="section-title">
                      <h2>Revisions</h2>
                      <button
                        className="text-button"
                        onClick={() =>
                          setEditor({
                            entity: "revisions",
                            project: currentProject,
                          })
                        }
                      >
                        <Plus size={15} />
                        Add revision
                      </button>
                    </div>
                    {data.revisions.some((r) => r.project_id === id) ? (
                      <div className="timeline">
                        {data.revisions
                          .filter((r) => r.project_id === id)
                          .sort(
                            (a, b) =>
                              Number(a.revision_number) -
                              Number(b.revision_number),
                          )
                          .map((r) => (
                            <article key={r.id} className="timeline-item">
                              <span className="timeline-dot">
                                {r.status === "Approved" ? (
                                  <Check size={13} />
                                ) : (
                                  r.revision_number
                                )}
                              </span>
                              <div>
                                <div className="revision-heading">
                                  <strong>Revision {r.revision_number}</strong>
                                  <select
                                    aria-label={`Revision ${r.revision_number} status`}
                                    disabled={working}
                                    value={String(r.status)}
                                    onChange={(e) =>
                                      act(
                                        "revisions",
                                        r,
                                        "status",
                                        e.target.value,
                                      )
                                    }
                                  >
                                    {revisionStatuses.map((s) => (
                                      <option key={s}>{s}</option>
                                    ))}
                                  </select>
                                </div>
                                <p className="preserve">{String(r.feedback)}</p>
                                <small>
                                  {dateLabel(r.created_at)}
                                  {r.version_id
                                    ? ` · Version ${data.thumbnail_versions.find((v) => v.id === r.version_id)?.version_number}`
                                    : ""}
                                  {r.due_date
                                    ? ` · Due ${dateLabel(r.due_date)}`
                                    : ""}
                                </small>
                              </div>
                            </article>
                          ))}
                      </div>
                    ) : (
                      <Empty
                        title="No revisions yet"
                        body="Keep client feedback and progress in one readable timeline."
                      />
                    )}
                  </section>
                </div>
                <aside>
                  <section className="panel detail-section">
                    <h2>Payment</h2>
                    {data.payments.some((p) => p.project_id === id) ? (
                      <div className="project-payments">
                        {data.payments
                          .filter((p) => p.project_id === id)
                          .map((p) => (
                            <div key={p.id}>
                              <div className="version-title">
                                <strong>{money(p.amount, p.currency)}</strong>
                                <Badge
                                  status={effectivePaymentStatus(p, today)}
                                />
                              </div>
                              <small>
                                {p.status === "Paid"
                                  ? "Paid " + dateLabel(p.paid_date)
                                  : "Due " + dateLabel(p.due_date)}
                                {p.archived_at ? " · Archived" : ""}
                              </small>
                              <p className="muted">
                                {String(p.payment_method)}
                              </p>
                              {p.status !== "Paid" && !p.archived_at && (
                                <button
                                  className="secondary"
                                  disabled={working}
                                  onClick={() => act("payments", p, "paid")}
                                >
                                  <Check size={15} />
                                  Mark paid
                                </button>
                              )}
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="muted">
                        No payment recorded. Choose New → Payment to add one.
                      </p>
                    )}
                  </section>
                  <section className="panel detail-section">
                    <h2>Notes</h2>
                    <p className="preserve muted">
                      {String(currentProject.notes) ||
                        "No project notes yet. Edit this project to add a thought, reference, or reminder."}
                    </p>
                  </section>
                  <p className="detail-foot">
                    Created {dateLabel(currentProject.created_at)}
                    <br />
                    Updated {dateLabel(currentProject.updated_at)}
                  </p>
                </aside>
              </div>
            </>
          )}
          {id && !currentProject && !currentClient && (
            <Empty
              title="Record not found"
              body="It may belong to another workspace. Return to the list to continue."
            />
          )}
          {page === "settings" && (
            <Settings
              data={data}
              demo={demo}
              theme={theme}
              onTheme={changeTheme}
              notify={setToast}
              onSaved={(values) => {
                setData((prev) => ({
                  ...prev,
                  email: demo ? values.email : prev.email,
                  profile: {
                    ...prev.profile,
                    name: values.name,
                    username: values.username,
                  },
                  settings: { ...prev.settings, ...values },
                }));
                if (!demo) router.refresh();
              }}
            />
          )}
        </main>
      </div>
      <nav className="bottom-nav">
        {nav.map(({ key, mobile, icon: Icon }) => (
          <Link
            href={href(key)}
            className={page === key ? "active" : ""}
            key={key}
          >
            <Icon size={21} />
            <span>{mobile}</span>
          </Link>
        ))}
      </nav>
      {toast && (
        <div className="toast" role="status">
          <CircleCheck size={18} />
          <span>{toast}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      {editor && (
        <Modal
          title={(editor.row ? "Edit " : "New ") + singular[editor.entity]}
          onClose={() => setEditor(null)}
        >
          <EntityForm
            entity={editor.entity}
            row={editor.row}
            project={editor.project}
            data={data}
            demo={demo}
            onSaved={(row) => saved(editor.entity, row)}
            onCancel={() => setEditor(null)}
          />
        </Modal>
      )}
      {confirm && (
        <Modal
          title={`${confirm.action === "archive" ? "Archive" : "Restore"} this ${singular[confirm.entity]}?`}
          onClose={() => setConfirm(null)}
        >
          <p className="muted">
            {confirm.action === "archive"
              ? "This item will leave your active lists. All related projects, payments, and history remain intact. You can restore it from the archived view."
              : "This item will return to your active lists."}
          </p>
          <footer className="form-footer">
            <button className="secondary" onClick={() => setConfirm(null)}>
              Cancel
            </button>
            <button
              className="primary"
              disabled={working}
              onClick={() => act(confirm.entity, confirm.row, confirm.action)}
            >
              {working
                ? "Saving…"
                : confirm.action === "archive"
                  ? "Archive"
                  : "Restore"}
            </button>
          </footer>
        </Modal>
      )}
      {searchOpen && (
        <Modal title="Find your work" onClose={() => setSearchOpen(false)}>
          <label className="global-search-input">
            <Search size={20} />
            <input
              autoFocus
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Clients, projects, video titles, thumbnail text…"
              aria-label="Search your workspace"
            />
          </label>
          <div className="search-results">
            {globalSearch.trim() ? (
              <>
                {data.clients
                  .filter((c) =>
                    [c.name, c.company].some((v) =>
                      String(v)
                        .toLowerCase()
                        .includes(globalSearch.toLowerCase()),
                    ),
                  )
                  .slice(0, 10)
                  .map((c) => (
                    <Link
                      key={c.id}
                      href={href("clients", c.id)}
                      onClick={() => setSearchOpen(false)}
                    >
                      <Users size={18} />
                      <div>
                        <strong>{String(c.name)}</strong>
                        <small>
                          Client · {String(c.company)}
                          {c.archived_at ? " · Archived" : ""}
                        </small>
                      </div>
                      <ChevronRight size={16} />
                    </Link>
                  ))}
                {data.projects
                  .filter((p) =>
                    [p.name, p.video_title, p.thumbnail_text].some((v) =>
                      String(v)
                        .toLowerCase()
                        .includes(globalSearch.toLowerCase()),
                    ),
                  )
                  .slice(0, 15)
                  .map((p) => (
                    <Link
                      key={p.id}
                      href={href("projects", p.id)}
                      onClick={() => setSearchOpen(false)}
                    >
                      <Layers size={18} />
                      <div>
                        <strong>{String(p.video_title)}</strong>
                        <small>
                          Project · {clientName(p.client_id)}
                          {p.archived_at ? " · Archived" : ""}
                        </small>
                      </div>
                      <ChevronRight size={16} />
                    </Link>
                  ))}
                {!data.clients.some((c) =>
                  [c.name, c.company].some((v) =>
                    String(v)
                      .toLowerCase()
                      .includes(globalSearch.toLowerCase()),
                  ),
                ) &&
                  !data.projects.some((p) =>
                    [p.name, p.video_title, p.thumbnail_text].some((v) =>
                      String(v)
                        .toLowerCase()
                        .includes(globalSearch.toLowerCase()),
                    ),
                  ) && (
                    <Empty
                      title="No matches"
                      body="Try a client name, video title, or a few words from a thumbnail."
                    />
                  )}
              </>
            ) : (
              <p className="muted search-hint">
                Start typing to find a client or project.
              </p>
            )}
          </div>
        </Modal>
      )}
    </div>
  );
}
