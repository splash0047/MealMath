import { test } from "node:test";
import assert from "node:assert/strict";
import { outletLink, restore, persist } from "../src/scan/outlet.ts";

test("keeps one direct restaurant link without tracking, never a homepage or redirect", () => {
  for (const link of [
    "https://www.swiggy.com/city/pune/example-rest123",
    "https://www.swiggy.com/menu/123",
    "https://www.zomato.com/pune/example/order",
  ]) {
    assert.equal(outletLink("Check " + link + "?tracking=x#data"), link);
  }
  for (const s of [
    "https://www.swiggy.com/",
    "https://www.zomato.com/pune",
    "https://www.swiggy.com.invalid/menu/123",
    "https://www.swiggy.com/menu/12/../13",
    "https://www.swiggy.com/menu/123 https://www.swiggy.com/menu/456",
    "https://short.invalid/s",
    "http://www.swiggy.com/menu/123",
    "javascript:alert(1)",
  ])
    assert.equal(outletLink(s), null);
});
test("rejects malformed saved prices and unsafe links on restore", () => {
  const row = {
    name: "Test",
    amount: 4000,
    terms: "test",
    at: 123,
    link: null,
  };
  const old = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  try {
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: {
        getItem: () =>
          JSON.stringify([
            row,
            { ...row, amount: -1 },
            { ...row, link: "https://example.com" },
          ]),
        setItem: () => {
          throw Error("full");
        },
      },
    });
    assert.deepEqual(restore(), [row]);
    assert.equal(persist([row]), false);
  } finally {
    if (old) Object.defineProperty(globalThis, "localStorage", old);
    else delete globalThis.localStorage;
  }
});

import { stage } from "../scripts/usb.mjs";
test("USB monitor discards arbitrary text, payloads and unrelated events", () => {
  assert.equal(stage("reading\r"), "reading");
  for (const line of [
    "",
    "review Test",
    "price ₹99",
    "data:image/jpeg",
    "12345678",
    "frame:payload",
    "denied",
  ])
    assert.equal(stage(line), null);
});
