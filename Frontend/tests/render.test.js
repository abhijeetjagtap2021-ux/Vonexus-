import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseNote } from "../src/lib/engine.js";

test("workspace views render with existing note data", async () => {
  const server = await createServer({ server: { middlewareMode: true }, appType: "custom" });
  try {
    const controls = await server.ssrLoadModule("/src/components/WorkspaceControls.jsx");
    const calendar = await server.ssrLoadModule("/src/pages/Calendar.jsx");
    const app = await server.ssrLoadModule("/src/App.jsx");
    const badges = await server.ssrLoadModule("/src/components/StatusBadge.jsx");
    const empty = await server.ssrLoadModule("/src/components/EmptyState.jsx");
    const note = parseNote("Met Rahul. Submit the report by Friday. Spent ₹200 on food.");
    const render = (component, props) => renderToStaticMarkup(createElement(component, props));
    assert.match(render(controls.NoteReview, { note }), /Review extracted information/);
    assert.match(render(controls.TasksPage, { notes: [note], onUpdate() {}, onSchedule() {} }), /Submit the report/);
    assert.match(render(controls.LedgerTools, { notes: [note], transactions: [] }), /Manage records/);
    assert.match(render(calendar.default, { events: [], setEvents() {} }), /My Calendar/);
    assert.match(render(badges.default, { status: "Overdue" }), /status-pill-danger/);
    assert.match(render(badges.default, { status: "Completed" }), /status-pill-success/);
    assert.match(render(empty.default, { title: "No notes", detail: "Capture a note", onAction() {} }), /empty-illustration/);
    assert.match(render(app.default), /Launch VoxNexus/);
  } finally {
    await server.close();
  }
});
