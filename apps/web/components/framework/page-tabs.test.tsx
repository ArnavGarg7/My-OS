import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { PageTabs } from "./page-tabs";
import { QuickStats } from "./quick-stats";

describe("PageTabs", () => {
  it("opens a section from More and then shows it as a tab", async () => {
    render(
      <PageTabs
        main={[{ value: "a", label: "Notes", content: "notes body" }]}
        more={[{ value: "b", label: "Wiki", content: "wiki body" }]}
      />,
    );
    expect(screen.getByText("notes body")).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Wiki" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "More" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Wiki" }));
    expect(await screen.findByText("wiki body")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Wiki" })).toHaveAttribute("data-state", "active");
  });
});

describe("QuickStats", () => {
  it("leaves out zeros and disappears when there is nothing", () => {
    const { container, rerender } = render(
      <QuickStats
        items={[
          { label: "Notes", value: 2 },
          { label: "Books", value: 0 },
        ]}
      />,
    );
    expect(screen.getByText("Notes")).toBeInTheDocument();
    expect(screen.queryByText("Books")).not.toBeInTheDocument();
    rerender(<QuickStats items={[{ label: "Books", value: 0 }]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
