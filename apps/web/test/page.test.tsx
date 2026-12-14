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
    expect(within(table).getAllByRole("row")).toHaveLength(27);
    expect(within(table).getAllByText("Not deployed")).toHaveLength(25);
    expect(within(table).getAllByText("Testnet deployed")).toHaveLength(1);
  });

  it("links to the source repository on GitHub", () => {
    render(<Home />);
    const links = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("href") === "https://github.com/cipher-cash/cipher");
    expect(links.length).toBeGreaterThanOrEqual(3);
    for (const a of links) expect(a.getAttribute("rel")).toContain("noreferrer");
  });

  it("links to the official X account", () => {
    render(<Home />);
    const links = screen
      .getAllByRole("link")
      .filter((a) => a.getAttribute("href") === "https://x.com/ciphercash_fi");
    expect(links.length).toBeGreaterThanOrEqual(2);
    for (const a of links) expect(a.getAttribute("rel")).toContain("noreferrer");
  });
});
