import { todayKey, type Data, type Row } from "./domain";
export function previewData(): Data {
  const now = new Date();
  const day = (offset: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + offset);
    return todayKey(d);
  };
  const row = (
    id: string,
    values: Record<string, string | number | null>,
  ): Row => ({
    id,
    user_id: "preview",
    created_at: now.toISOString(),
    updated_at: now.toISOString(),
    ...values,
  });
  const clients = [
    row("c1", {
      name: "Alex Morgan",
      company: "The Everyday Edit",
      email: "alex@example.com",
      phone: "",
      country: "United States",
      default_price: 150,
      currency: "USD",
      status: "Active",
      notes:
        "A thoughtful, editorial style. Keep the text to four words or fewer.",
      archived_at: null,
    }),
    row("c2", {
      name: "Jamie Chen",
      company: "Made by Jamie",
      email: "jamie@example.com",
      phone: "",
      country: "United Kingdom",
      default_price: 90,
      currency: "GBP",
      status: "Active",
      notes: "",
      archived_at: null,
    }),
    row("c3", {
      name: "Sam Rivera",
      company: "Off the Map",
      email: "sam@example.com",
      phone: "",
      country: "United States",
      default_price: 120,
      currency: "USD",
      status: "Trial",
      notes: "",
      archived_at: null,
    }),
    row("c4", {
      name: "Jordan Lee",
      company: "Better with Less",
      email: "jordan@example.com",
      phone: "",
      country: "Canada",
      default_price: 180,
      currency: "USD",
      status: "Active",
      notes: "",
      archived_at: null,
    }),
  ];
  const project = (
    id: string,
    client: string,
    title: string,
    status: string,
    deadline: number,
    price: number,
    currency = "USD",
  ) =>
    row(id, {
      client_id: client,
      name: title,
      video_title: title,
      thumbnail_text: "",
      deadline: day(deadline),
      price,
      currency,
      status,
      priority: "Normal",
      drive_link: "",
      notes: "",
      archived_at: null,
      completed_at: status === "Completed" ? now.toISOString() : null,
    });
  const projects = [
    project(
      "p1",
      "c1",
      "I changed my morning routine for 30 days",
      "Revision",
      0,
      150,
    ),
    project(
      "p2",
      "c2",
      "A studio that finally feels like me",
      "Designing",
      1,
      90,
      "GBP",
    ),
    project(
      "p3",
      "c3",
      "48 hours in a city I’d never heard of",
      "Sent",
      3,
      120,
    ),
    project("p4", "c4", "The things I stopped buying", "Approved", -1, 180),
    project("p5", "c1", "A slower kind of Sunday", "Completed", -4, 150),
    project("p6", "c2", "My creative reset", "Completed", -5, 90, "GBP"),
  ];
  const payment = (
    id: string,
    client: string,
    project: string,
    amount: number,
    status: string,
    currency = "USD",
  ) =>
    row(id, {
      client_id: client,
      project_id: project,
      amount,
      currency,
      status,
      payment_method: "Bank transfer",
      due_date: day(status === "Overdue" ? -2 : 4),
      paid_date: status === "Paid" ? day(-1) : null,
      notes: "",
      archived_at: null,
    });
  return {
    clients,
    projects,
    thumbnail_versions: [],
    revisions: [
      row("r1", {
        project_id: "p1",
        version_id: null,
        revision_number: 1,
        feedback:
          "Make the headline a little larger and bring the face forward.",
        status: "Requested",
        due_date: day(0),
      }),
    ],
    payments: [
      payment("pay1", "c4", "p4", 180, "Overdue"),
      payment("pay2", "c1", "p1", 150, "Pending"),
      payment("pay3", "c2", "p6", 90, "Paid", "GBP"),
    ],
    profile: row("profile", { name: "Taylor", username: "taylor" }),
    settings: row("settings", {
      business_name: "Your design studio",
      default_currency: "USD",
      default_price: 150,
      theme: "System",
    }),
    email: "taylor@example.com",
  };
}
