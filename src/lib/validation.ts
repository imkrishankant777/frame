import { z } from "zod";
import {
  currencies,
  clientStatuses,
  projectStatuses,
  revisionStatuses,
  versionStatuses,
} from "./domain";
const text = z.string().trim().max(10000).default("");
const name = z.string().trim().min(1, "Please enter a name.").max(200);
const amount = z.coerce
  .number()
  .finite()
  .min(0)
  .max(999999999)
  .multipleOf(0.01);
const date = z
  .union([z.literal(""), z.iso.date()])
  .nullable()
  .transform((v) => v || null);
const currency = z.enum(currencies);
const uuid = z.uuid();
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9_]{3,30}$/,
    "Username must be 3–30 letters, numbers, or underscores.",
  );
export const schemas = {
  clients: z.object({
    name,
    company: text,
    email: z.union([z.literal(""), z.email()]),
    phone: z.string().max(50),
    country: z.string().max(100),
    default_price: amount,
    currency,
    status: z.enum(clientStatuses),
    notes: text,
  }),
  projects: z.object({
    client_id: uuid,
    name,
    video_title: name,
    thumbnail_text: text,
    deadline: date,
    price: amount,
    currency,
    status: z.enum(projectStatuses),
    priority: z.enum(["Normal", "High"]),
    drive_link: z.union([
      z.literal(""),
      z
        .url()
        .refine((v) => /^https?:\/\//.test(v), "Use an http or https link."),
    ]),
    notes: text,
  }),
  payments: z
    .object({
      client_id: uuid,
      project_id: uuid,
      amount,
      currency,
      status: z.enum(["Pending", "Paid", "Overdue"]),
      payment_method: z.string().max(100),
      due_date: date,
      paid_date: date,
      notes: text,
    })
    .refine((v) => v.status !== "Paid" || Boolean(v.paid_date), {
      message: "A paid payment needs a paid date.",
      path: ["paid_date"],
    }),
  thumbnail_versions: z.object({
    project_id: uuid,
    image_path: z.string().min(1).max(500),
    notes: text,
    status: z.enum(versionStatuses).exclude(["Final"]),
  }),
  revisions: z.object({
    project_id: uuid,
    version_id: z
      .union([z.literal(""), uuid])
      .nullable()
      .transform((v) => v || null),
    feedback: z.string().trim().min(1).max(10000),
    due_date: date,
    status: z.enum(revisionStatuses),
  }),
};
export const settingsSchema = z.object({
  name,
  username,
  email: z.email(),
  business_name: z.string().max(200),
  default_currency: currency,
  default_price: amount,
  theme: z.enum(["System", "Light", "Dark"]),
});
