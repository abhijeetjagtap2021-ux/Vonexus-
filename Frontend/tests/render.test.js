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
    assert.match(render(app.default), /quote-mark-open/);
    assert.match(render(app.default), /quote-mark-close/);

    const interactions = await server.ssrLoadModule("/src/components/Interactions.jsx");
    assert.match(render(interactions.SquashToggle, { checked: true, label: "Dark mode", onChange() {} }), /role="switch"/);
    assert.match(render(interactions.HoldToDeleteButton, { label: "Hold to delete", onDelete() {} }), /hold-delete-btn/);
    assert.match(render(interactions.GlidingTabs, { activeId: "a", items: [{ id: "a", label: "Day" }, { id: "b", label: "Week" }], onChange() {} }), /gliding-pill/);
    assert.match(render(interactions.ButtonMenu, { triggerLabel: "New note", items: [{ id: "x", label: "Capture" }] }), /button-menu-surface/);
    assert.match(render(interactions.SkeletonHandoff, { loading: true, variant: "transcript" }), /skeleton-stage/);
    const readyHandoff = render(interactions.SkeletonHandoff, { loading: false, children: "Ready content" });
    assert.match(readyHandoff, /skeleton-content-reveal/);
    assert.match(readyHandoff, /Ready content/);
    assert.doesNotMatch(readyHandoff, /skeleton-stage/);
    assert.match(render(interactions.ProgressButton, { label: "Process note", onClick() {} }), /progress-morph-btn/);
    assert.match(render(interactions.SearchUnroll, { open: true, value: "Rahul", results: [{ id: "1", type: "Note", title: "Met Rahul" }], onChange() {}, onOpenChange() {} }), /search-unroll-bar/);
    assert.match(render(interactions.DragTiltGrid, { items: [{ id: "Expenses", label: "Expenses" }], onReorder() {}, renderItem: (item, { dragHandle }) => createElement("div", null, dragHandle, item.label) }), /drag-tilt-handle/);
    assert.match(render(interactions.ElasticPull, { onRefresh() {} }, "Body"), /elastic-pull-root/);
    assert.match(render(interactions.LiquidHeart, { active: true, onToggle() {}, label: "Note" }), /liquid-wave-front/);

    const pagePreview = await server.ssrLoadModule("/src/components/PagePreview.jsx");
    assert.match(render(pagePreview.default, { view: "dashboard" }), /page-preview-card/);
    assert.match(render(pagePreview.default, { view: "calendar" }), /SCHEDULE/);
  } finally {
    await server.close();
  }
});
