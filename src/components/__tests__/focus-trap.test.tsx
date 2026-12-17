// @vitest-environment jsdom
import React, { useState } from "react";
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Drawer } from "../Drawer";
import { ConfirmDialog } from "../ConfirmDialog";
import { AppProvider, useAppContext } from "../AppContext";

// Mock matchMedia for jsdom
beforeEach(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
});

afterEach(() => {
  cleanup();
});

function DrawerTypingHarness({ initialOpen = true }: { initialOpen?: boolean }) {
  const [open, setOpen] = useState(initialOpen);
  const [text, setText] = useState("");
  const [notes, setNotes] = useState("");
  const [renderCount, setRenderCount] = useState(0);

  return (
    <div>
      <button type="button" onClick={() => setOpen(true)}>
        Open trigger
      </button>
      <Drawer
        open={open}
        // Inline arrow creates a new function identity on every keystroke!
        onClose={() => setOpen(false)}
        title="Add Leave"
      >
        <form>
          <label htmlFor="reason-input">Reason</label>
          <input
            id="reason-input"
            type="text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setRenderCount((c) => c + 1);
            }}
          />
          <label htmlFor="notes-area">Notes</label>
          <textarea
            id="notes-area"
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              setRenderCount((c) => c + 1);
            }}
          />
          <button type="button" data-testid="save-btn">
            Save ({renderCount})
          </button>
        </form>
      </Drawer>
    </div>
  );
}

function ConfirmDialogHarness() {
  const [note, setNote] = useState("");
  return (
    <AppProvider>
      <ConfirmInner note={note} setNote={setNote} />
      <ConfirmDialog />
    </AppProvider>
  );
}

function ConfirmInner({
  note,
  setNote,
}: {
  note: string;
  setNote: React.Dispatch<React.SetStateAction<string>>;
}) {
  const { requestConfirm } = useAppContext();
  return (
    <div>
      <button
        type="button"
        onClick={() =>
          requestConfirm({
            title: "Confirm action",
            message: "Proceed with this change?",
            onConfirm: () => {},
          })
        }
      >
        Trigger confirm
      </button>
      <label htmlFor="outside-note">Outside note</label>
      <input
        id="outside-note"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
    </div>
  );
}

describe("Drawer & ConfirmDialog focus management (Issue 1)", () => {
  it("keeps focus in controlled text input when typing 30+ chars with inline onClose", async () => {
    const user = userEvent.setup();
    render(<DrawerTypingHarness initialOpen={true} />);

    const input = screen.getByLabelText("Reason") as HTMLInputElement;
    // First form field should be focused on open
    expect(document.activeElement).toBe(input);

    const longText = "Medical appointment in Bengaluru morning";
    await user.type(input, longText);

    expect(input.value).toBe(longText);
    expect(document.activeElement).toBe(input);
  });

  it("keeps focus in controlled textarea when typing with inline onClose", async () => {
    const user = userEvent.setup();
    render(<DrawerTypingHarness initialOpen={true} />);

    const textarea = screen.getByLabelText("Notes") as HTMLTextAreaElement;
    await user.click(textarea);
    expect(document.activeElement).toBe(textarea);

    const msg = "Covering both CS and ACC slots for Kaveri Botanics";
    await user.type(textarea, msg);

    expect(textarea.value).toBe(msg);
    expect(document.activeElement).toBe(textarea);
  });

  it("focuses first form field once on open and does not re-focus when onClose identity changes", async () => {
    const user = userEvent.setup();
    render(<DrawerTypingHarness initialOpen={true} />);

    const input = screen.getByLabelText("Reason") as HTMLInputElement;
    const textarea = screen.getByLabelText("Notes") as HTMLTextAreaElement;
    expect(document.activeElement).toBe(input);

    // Move focus to textarea and type (triggers parent re-render & new onClose)
    await user.click(textarea);
    await user.type(textarea, "abc");
    expect(document.activeElement).toBe(textarea);
  });

  it("traps Tab/Shift+Tab inside Drawer, closes on Escape, and restores focus to trigger", async () => {
    const user = userEvent.setup();
    render(<DrawerTypingHarness initialOpen={false} />);

    const trigger = screen.getByRole("button", { name: "Open trigger" });
    await user.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Add Leave" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");

    const closeBtn = screen.getByRole("button", { name: "Close panel" });
    const input = screen.getByLabelText("Reason");
    const textarea = screen.getByLabelText("Notes");
    const saveBtn = screen.getByTestId("save-btn");

    // First form field is focused on open
    expect(document.activeElement).toBe(input);

    // Tab forward through remaining elements and wrap to closeBtn
    await user.tab();
    expect(document.activeElement).toBe(textarea);
    await user.tab();
    expect(document.activeElement).toBe(saveBtn);
    await user.tab();
    expect(document.activeElement).toBe(closeBtn);

    // Shift+Tab from closeBtn wraps back to saveBtn
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(saveBtn);

    // Escape closes and returns focus to trigger
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("ConfirmDialog opens with role=alertdialog, traps Tab, and closes on Escape restoring focus", async () => {
    const user = userEvent.setup();
    render(<ConfirmDialogHarness />);

    const trigger = screen.getByRole("button", { name: "Trigger confirm" });
    await user.click(trigger);

    const alert = screen.getByRole("alertdialog");
    expect(alert.getAttribute("aria-modal")).toBe("true");

    const cancelBtn = screen.getByRole("button", { name: "Cancel" });
    const confirmBtn = screen.getByRole("button", { name: "Confirm" });
    expect(document.activeElement).toBe(cancelBtn);

    await user.tab();
    expect(document.activeElement).toBe(confirmBtn);
    await user.tab();
    expect(document.activeElement).toBe(cancelBtn);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
});
