import { grounded, offerText } from "../src/scan/offers.ts";

// This fixed endpoint is a local llama.cpp process. No tools or external APIs.
const url = "http://127.0.0.1:8091/v1/chat/completions";
const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    percent: { type: "integer" },
    discount: { type: "integer" },
    minimum: { type: "integer" },
  },
  required: ["percent", "discount", "minimum"],
};
const examples = [
  ["40% off up to ₹150 above ₹79", [40, 150, 79]],
  ["get 50% off up to ₹90 on orders above ₹149", [50, 90, 149]],
  ["minimum order of ₹250, save 30% capped at ₹75", [30, 75, 250]],
  ["flat ₹45 off from ₹120", [0, 45, 120]],
  ["save 60% up to ₹125 when you spend over ₹189", [60, 125, 189]],
];
function message(content) {
  return { role: "user", content: content.replaceAll("₹", "Rs ") };
}
export async function infer(raw, { request = fetch, signal, key } = {}) {
  const source = offerText(raw);
  if (!source) return null;
  const messages = [
    {
      role: "system",
      content:
        "Extract one offer as JSON. Copy numbers exactly. percent is the rate (0 for flat). discount is the maximum rupees off or flat rupees. minimum is the spend in rupees. Do not calculate.",
    },
    ...examples.flatMap(([s, [percent, discount, minimum]]) => [
      message(s),
      {
        role: "assistant",
        content: JSON.stringify({ percent, discount, minimum }),
      },
    ]),
    message(source),
  ];
  const timeout = AbortSignal.timeout(75000);
  const res = await request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(key ? { authorization: "Bearer " + key } : {}),
    },
    redirect: "error",
    signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    body: JSON.stringify({
      model: "mealmath",
      messages,
      temperature: 0,
      max_tokens: 50,
      stream: false,
      response_format: { type: "json_object", schema },
    }),
  });
  if (!res.ok) throw Error("local model unavailable");
  const reply = (await res.json()).choices?.[0];
  const data = reply?.message?.content;
  if (
    reply?.finish_reason !== "stop" ||
    typeof data !== "string" ||
    data.length > 400
  )
    return null;
  try {
    const candidate = JSON.parse(data);
    if (
      !candidate ||
      Object.keys(candidate).sort().join(",") !== "discount,minimum,percent"
    )
      return null;
    // Preserve the written threshold semantics independently of generated amounts.
    const threshold = /\b(?:over|above|more than)\b/.test(source)
      ? "above"
      : "from";
    return grounded(source, { ...candidate, threshold });
  } catch {
    return null;
  }
}
