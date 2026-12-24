import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { makeRecord, makeRule } from "@myos/core/automation";
import { AutomationList } from "./AutomationList";
import { AutomationHistory } from "./AutomationHistory";
import { AutomationEditor } from "./AutomationEditor";
import { TRIGGER_ICON } from "./automation-icons";

describe("automation-icons", () => {
  it("has an icon for every trigger kind", () => {
    expect(Object.keys(TRIGGER_ICON)).toHaveLength(18);
  });
});

describe("AutomationList", () => {
  const rule = makeRule({
    id: "a",
    name: "Morning plan",
    status: "enabled",
    description: "",
    trigger: { kind: "time", event: "daily 07:00" },
    actions: [{ id: "a1", kind: "generate_planner", params: {}, order: 0 }],
  });

  it("says what a rule does, and switches it", async () => {
    const onToggle = vi.fn();
    render(<AutomationList rules={[rule]} onToggle={onToggle} onDelete={vi.fn()} />);
    expect(screen.getByText("Every day at 07:00, plan my day")).toBeInTheDocument();
    const control = screen.getByRole("switch", { name: "Morning plan" });
    expect(control).toBeChecked();
    await userEvent.click(control);
    expect(onToggle).toHaveBeenCalledWith(rule);
  });

  it("deletes the person's rules but not the built-in ones", async () => {
    const onDelete = vi.fn();
    const { rerender } = render(
      <AutomationList rules={[rule]} onToggle={vi.fn()} onDelete={onDelete} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Delete Morning plan" }));
    expect(onDelete).toHaveBeenCalledWith("a");
    rerender(
      <AutomationList
        rules={[{ ...rule, builtIn: true }]}
        onToggle={vi.fn()}
        onDelete={onDelete}
      />,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("AutomationHistory", () => {
  it("names the rule and leaves out runs that did nothing", () => {
    const rules = [makeRule({ id: "a", name: "Morning plan" })];
    render(
      <AutomationHistory
        rules={rules}
        records={[
          makeRecord({ id: "1", ruleId: "a", outcome: "completed" }),
          makeRecord({ id: "2", ruleId: "a", outcome: "failed" }),
          makeRecord({ id: "3", ruleId: "a", outcome: "skipped" }),
        ]}
      />,
    );
    expect(screen.getAllByText("Morning plan")).toHaveLength(2);
    expect(screen.getByText(/work/)).toBeInTheDocument();
  });
  it("is not there without runs", () => {
    const { container } = render(<AutomationHistory rules={[]} records={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("AutomationEditor", () => {
  it("makes a rule from a time and a reminder", async () => {
    const onCreate = vi.fn();
    render(<AutomationEditor onCreate={onCreate} pending={false} />);
    expect(screen.getByRole("button", { name: "Add automation" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Remind me to"), "water the plants");
    await userEvent.click(screen.getByRole("button", { name: "Add automation" }));
    expect(onCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        trigger: { kind: "time", event: "daily 20:00" },
        actions: [
          expect.objectContaining({
            kind: "generate_notification",
            params: { title: "Water the plants" },
          }),
        ],
      }),
    );
  });

  it("warns when quiet hours will hold the reminder", () => {
    render(
      <AutomationEditor
        onCreate={vi.fn()}
        pending={false}
        quietHours={{ start: "19:00", end: "07:00" }}
      />,
    );
    expect(screen.getByText(/waits until 07:00/)).toBeInTheDocument();
  });
});
