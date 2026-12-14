import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "@/app/page";

afterEach(cleanup);

describe("landing page", () => {
  it("states pre-audit status and shows no fabricated metrics", () => {
    render(<Home />);
    expect(screen.getAllByText(/not audited/i).length).toBeGreaterThan(0);
    expect(screen.queryByText(/bTVLb/)).toBeNull();
    expect(screen.queryByText(/\$\d/)).toBeNull();
  });

  it("renders the compatibility table with every network", () => {
    render(<Home />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(13);
    expect(within(table).getAllByText("Not deployed")).toHaveLength(11);
    expect(within(table).getAllByText("Testnet deployed")).toHaveLength(1);
  });
});
