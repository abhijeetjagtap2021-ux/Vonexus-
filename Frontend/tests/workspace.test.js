import test from "node:test";
import assert from "node:assert/strict";
import { parseNote, buildInsights, isStoredState } from "../src/lib/engine.js";
import { actionsForNote, dateKey, inferTaskDate, isOverdue, searchWorkspace, transactionsCsv, workspaceTasks } from "../src/lib/workspace.js";

test("task dates and completion work with existing notes", () => {
  const note = parseNote("Submit the report by Friday.", "2026-12-14T10:00:00");
  const [task] = workspaceTasks([note]);
  assert.equal(task.date, "2026-12-18");
  assert.equal(isOverdue(task, new Date("2026-12-19T12:00:00")), true);
  assert.equal(isOverdue({ ...task, status: "completed" }, new Date("2026-12-19T12:00:00")), false);
  assert.equal(inferTaskDate("tomorrow", new Date(2026, 11, 31)), "2027-01-01");
  assert.equal(dateKey(new Date(2026, 0, 2)), "2026-01-02");
});

test("workspace search finds records and links to their locations", () => {
  const note = parseNote("Met Rahul. Submit the report by Friday.", "2026-12-14T10:00:00");
  assert.equal(searchWorkspace([note], [], [], "Rahul")[0].target, "note-" + note.id);
  assert.equal(searchWorkspace([note], [], [], "report").some((x) => x.type === "Task"), true);
  assert.equal(searchWorkspace([], [], [], "missing").length, 0);
});

test("reviewed data generates local actions and supports stored state", () => {
  const note = parseNote("Submit the report by Friday. Collect ₹150 from Shivam for printout.");
  note.actions = actionsForNote(note);
  assert.equal(note.actions.some((x) => x.kind === "Calendar"), true);
  assert.equal(note.actions.some((x) => x.kind === "Payment message"), true);
  assert.equal(isStoredState({ notes: [note], sent: {}, report: [], transactions: [] }), true);
  assert.equal(buildInsights([note]).openTasks.length, 1);
});

test("CSV quotes commas and line breaks", () => {
  const csv = transactionsCsv([{ date: "2026-12-19", type: "expense", description: 'Lunch, "today"', category: "Food", amount: 25 }]);
  assert.match(csv, /"Lunch, ""today"""/);
  assert.match(csv, /"25"/);
});
