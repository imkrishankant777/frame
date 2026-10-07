import { test } from "node:test";
import assert from "node:assert/strict";
import {
  csv,
  effectivePaymentStatus,
  totalsByCurrency,
  activeProject,
  todayKey,
  type Row,
} from "../src/lib/domain.ts";
const row = (values: Partial<Row>): Row => ({
  id: "test",
  user_id: "owner",
  created_at: "2026-10-06",
  updated_at: "2026-10-06",
  ...values,
});
test("currency totals never mix currencies", () => {
  assert.deepEqual(
    totalsByCurrency([
      row({ amount: 100, currency: "USD" }),
      row({ amount: 200, currency: "INR" }),
      row({ amount: 50, currency: "USD" }),
    ]),
    { USD: 150, INR: 200 },
  );
});
test("paid remains paid even after its due date", () => {
  assert.equal(
    effectivePaymentStatus(
      row({ status: "Paid", due_date: "2026-01-01" }),
      "2026-10-06",
    ),
    "Paid",
  );
  assert.equal(
    effectivePaymentStatus(
      row({ status: "Pending", due_date: "2026-10-05" }),
      "2026-10-06",
    ),
    "Overdue",
  );
  assert.equal(
    effectivePaymentStatus(
      row({ status: "Pending", due_date: "2026-10-06" }),
      "2026-10-06",
    ),
    "Pending",
  );
});
test("archive and completed states leave active work", () => {
  assert.equal(
    activeProject(row({ status: "Designing", archived_at: null })),
    true,
  );
  assert.equal(activeProject(row({ status: "Completed" })), false);
  assert.equal(
    activeProject(row({ status: "Designing", archived_at: "2026-10-06" })),
    false,
  );
});
test("CSV preserves quotes and line breaks and blocks spreadsheet formulas", () => {
  const result = csv([
    row({ name: '=HYPERLINK("unsafe")', notes: 'first\nsecond, "quoted"' }),
  ]);
  assert.ok(result.includes('"\'=HYPERLINK(""unsafe"")"'));
  assert.ok(result.includes('"first\nsecond, ""quoted"""'));
  assert.ok(result.startsWith("\uFEFF"));
});
test("local calendar dates do not shift through UTC", () => {
  assert.equal(todayKey(new Date(2026, 9, 6, 0, 1)), "2026-10-06");
});
