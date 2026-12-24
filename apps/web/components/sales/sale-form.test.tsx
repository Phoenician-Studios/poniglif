// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { SaleResult } from "../../server/sale-actions";
import { RecordSale } from "./record-sale";
import { SaleForm } from "./sale-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
  unstable_rethrow: () => {},
}));

afterEach(cleanup);

const owned = [
  {
    purchaseId: "march",
    quantity: 2,
    costCents: 3800,
    purchasedOn: "2026-03-03",
  },
  {
    purchaseId: "june",
    quantity: 1,
    costCents: 4450,
    purchasedOn: "2026-06-18",
  },
];
const sale = {
  id: "sale",
  userId: "ana",
  printingId: "p",
  quantity: 1,
  priceCents: 5500,
  feeCents: 620,
  soldOn: "2026-12-01",
  createdAt: new Date(0),
  copies: [{ ...owned[0]!, quantity: 1 }],
};
const profit = () => screen.getByText("Realized profit or loss").parentElement;

it("works out the profit while the form is filled in", async () => {
  const user = userEvent.setup();
  render(<RecordSale printingId="p" owned={owned} send={vi.fn()} />);

  expect(profit()?.textContent).toContain("Fill in the fields above first.");
  await user.type(screen.getByLabelText("Price per copy, $"), "56");
  await user.type(screen.getByLabelText("Total fees, $"), "6.40");
  expect(profit()?.textContent).toContain("+$11.60");
  expect(profit()?.textContent).toContain(
    "$56.00 sale − $6.40 fees − $38.00 Cost",
  );

  await user.click(screen.getByLabelText(/Bought Jun 18, 2026/));
  expect(profit()?.textContent).toContain("+$5.10");

  const copies = screen.getByLabelText("Copies sold");
  await user.clear(copies);
  await user.type(copies, "4");
  expect(profit()?.textContent).toContain("Fill in the fields above first.");
});

it("starts a change with the copies that were sold", async () => {
  const user = userEvent.setup();
  const send = vi.fn<(form: FormData) => Promise<SaleResult>>(async () => ({
    outcome: "missing",
  }));
  const pickSent = () => send.mock.lastCall?.[0].get("firstPurchaseId");
  const save = () =>
    user.click(screen.getByRole("button", { name: "Save changes" }));
  const sold = [{ ...owned[1]!, quantity: 1 }];
  render(
    <SaleForm
      printingId="p"
      owned={owned}
      sale={{ ...sale, copies: sold }}
      send={send}
    />,
  );

  expect(screen.getByLabelText(/Bought Jun 18, 2026/)).toHaveProperty(
    "checked",
    true,
  );
  expect(screen.getByText("You had 3.")).toBeTruthy();
  expect(profit()?.textContent).toContain("+$4.30");

  // Only a new pick is sent, so nothing else can change the copies.
  await save();
  expect(pickSent()).toBeNull();
  await user.click(screen.getByLabelText(/bought Mar 3, 2026/));
  await save();
  expect(pickSent()).toBe("march");
});

it("says so when there's nothing to sell", () => {
  render(<RecordSale printingId="p" owned={[]} send={vi.fn()} />);

  expect(screen.getByText(/You don’t own a copy to sell/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Save sale" })).toBeNull();
});
