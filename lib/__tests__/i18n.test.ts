import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import hi from "../i18n/hi.json";
import { setI18nLanguage, translateText } from "../i18n";

afterEach(() => setI18nLanguage("en"));

const slots = (text: string) => new Set(text.match(/\{\{\w+\}\}/g) ?? []);

test("English is left exactly as written", () => {
  assert.equal(translateText("Log in"), "Log in");
  assert.equal(translateText("  Two  spaces "), "  Two  spaces ");
});

test("Hindi: whole strings, and spaces around them are kept", () => {
  setI18nLanguage("hi");
  assert.equal(translateText("Log in"), "लॉग इन करें");
  assert.equal(translateText("New to Nura? "), "Nura पर नए हैं? ");
});

test("Hindi: numbers and names inside a sentence", () => {
  setI18nLanguage("hi");
  assert.equal(translateText("In 20 days"), "20 दिन में");
  assert.equal(translateText("You're all set, Asha"), "सब तैयार है, Asha");
  assert.equal(translateText("Your period is 1 day late"), translateText("Your period is 1 days late"));
  assert.equal(translateText("Your period is 1 day late"), "आपका पीरियड 1 दिन लेट है");
});

test("Hindi: dates, and parts joined with a dot", () => {
  setI18nLanguage("hi");
  assert.equal(translateText("January 14"), "14 जनवरी");
  assert.equal(translateText("Friday, 25 December"), "शुक्रवार, 25 दिसंबर");
  assert.equal(translateText("Jan 14 – Jan 19"), "14 जनवरी – 19 जनवरी");
  assert.equal(translateText("Day 3 · Period"), "दिन 3 · पीरियड");
});

test("Hindi: anything unknown stays in English, never half and half", () => {
  setI18nLanguage("hi");
  for (const text of ["Try a ten minute walk after dinner", "Add some ginger to your morning tea", "Dr. Asha Rao", "Plate of Leafy Greens", "Try a dance class", "Logged your very first day", "123", "nura@example.com"]) {
    assert.equal(translateText(text), text);
  }
});

test("every Hindi line only uses the slots its English has, and isn't empty", () => {
  for (const [en, text] of Object.entries(hi)) {
    assert.ok(text.trim(), `empty: ${en}`);
    for (const slot of slots(text)) assert.ok(slots(en).has(slot), `${slot} in "${text}" is not in "${en}"`);
  }
});
