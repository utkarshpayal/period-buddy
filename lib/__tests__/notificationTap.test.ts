import test from "node:test";
import assert from "node:assert/strict";
import { isNotificationTap, notificationTapId, parseOpenedTaps, rememberOpenedTap } from "../notificationTap";

test("an ordinary Android launch with extras isn't a tap", () => {
  assert.equal(isNotificationTap(null, {}), false);
  assert.equal(isNotificationTap(undefined, { profile: 0, "android.intent.extra.REFERRER": "x" }), false);
  assert.equal(isNotificationTap("", { type: 3 }), false);
});

test("a real push is a tap, with or without a message id", () => {
  assert.equal(isNotificationTap("0:17%abc", {}), true);
  assert.equal(isNotificationTap(null, { notificationId: "n1", type: "system" }), true);
  assert.equal(isNotificationTap(null, { type: "period_reminder" }), true);
});

test("a type alone never identifies a tap, so the next one of that type still opens", () => {
  assert.equal(notificationTapId(null, { type: "period_reminder" }), null);
  assert.equal(notificationTapId(null, { notificationId: "n1" }), "n1");
  assert.equal(notificationTapId("m1", { notificationId: "n1" }), "m1");
});

test("opened taps are remembered, newest last, up to 20", () => {
  let opened = parseOpenedTaps(null);
  for (let i = 0; i < 25; i += 1) opened = rememberOpenedTap(opened, `m${i}`);
  assert.equal(opened.length, 20);
  assert.equal(opened.at(-1), "m24");
  assert.deepEqual(rememberOpenedTap(["a", "b"], "a"), ["b", "a"]);
  assert.deepEqual(parseOpenedTaps(JSON.stringify(["a", 1])), ["a"]);
  assert.deepEqual(parseOpenedTaps("{broken"), []);
});
