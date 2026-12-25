import assert from "node:assert/strict";
import { test } from "node:test";
import { FEATURE_REGISTRY } from "../appConfig";
import { matchLocalCommand, savedTags, spokenLanguage, voiceRoutes } from "../voiceCommands";

test("short commands run on the phone, in English, Hinglish and Hindi", () => {
  for (const text of ["Stop.", "Bye!", "That's all", "band karo", "बंद करो।", "बस"]) assert.deepEqual(matchLocalCommand(text), { type: "close" }, text);
  for (const text of ["Undo", "undo that.", "That was wrong", "वापस लो।"]) assert.deepEqual(matchLocalCommand(text), { type: "undo" }, text);
  for (const text of ["Go back", "peeche jao", "वापस जाओ।"]) assert.deepEqual(matchLocalCommand(text), { type: "back" }, text);
  for (const text of ["Turn on dark mode", "dark mode karo", "डार्क मोड ऑन करो", "light mode band karo"]) {
    assert.deepEqual(matchLocalCommand(text), { type: "theme", dark: true }, text);
  }
  for (const text of ["light mode", "dark mode off", "डार्क मोड बंद करो"]) assert.deepEqual(matchLocalCommand(text), { type: "theme", dark: false }, text);
  assert.deepEqual(matchLocalCommand("switch the app to Hindi"), { type: "language", language: "hi" });
  assert.deepEqual(matchLocalCommand("ऐप को इंग्लिश में करो"), { type: "language", language: "en" });
});

test("anything longer or a question goes to the agent", () => {
  for (const text of [
    "",
    "my period stopped",
    "stop my reminders",
    "is dark mode bad for my eyes",
    "undo the cramps I logged yesterday",
    "I have cramps",
    "how do you say cramps in Hindi",
    "मुझे दर्द है",
  ]) {
    assert.equal(matchLocalCommand(text), null, text);
  }
});

test("every feature can be opened by voice, and a partner gets only their own screens", () => {
  const owner = voiceRoutes(false);
  for (const feature of FEATURE_REGISTRY) if (feature.key !== "nuraAi") assert.ok(owner[feature.key], feature.key);
  assert.equal(owner.home.tab, true);
  const viewer = voiceRoutes(true);
  assert.equal(viewer.tracker, undefined);
  assert.equal(viewer.documents, undefined);
  assert.ok(viewer.partnerChat);
});

test("savedTags names what was written, keeping the person's own words apart", () => {
  assert.deepEqual(savedTags({ flow: "medium", symptoms: ["tender-breasts"], moods: ["lowEnergy"], waterIntake: 500, note: "day off", medication: ["iron"] }), [
    { text: "Medium flow" },
    { text: "Tender breasts" },
    { text: "Low energy" },
    { text: "500 ml water" },
    { text: "iron", own: true },
    { text: "day off", own: true },
  ]);
  assert.deepEqual(savedTags({ flow: "none", removeSymptoms: ["cramps"] }).map((t) => t.text), ["No flow", "Removed: Cramps"]);
  assert.deepEqual(savedTags({}), []);
});

test("spokenLanguage follows English or Hindi, else the picked language", () => {
  assert.equal(spokenLanguage("hi-IN", "en-IN"), "hi-IN");
  assert.equal(spokenLanguage("mr-IN", "en-IN"), "en-IN");
  assert.equal(spokenLanguage(null, "hi-IN"), "hi-IN");
});
