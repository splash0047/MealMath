// A shared link is user-provided context, never proof of eligibility.
// Reject homepages, redirects and opaque short links. Drop tracking parameters.
export function outletLink(input: unknown): string | null {
  if (typeof input !== "string" || input.length > 2048) return null;
  const links = input.match(/https?:\/\/[^\s]+/gi);
  if (links?.length !== 1) return null;
  const url = links[0].split(/[?#]/)[0];
  const swiggy =
    /^https:\/\/www\.swiggy\.com\/(?:city\/[a-z0-9-]+\/[a-z0-9-]+-rest[1-9]\d*|menu\/[1-9]\d*)\/?$/;
  const zomato =
    /^https:\/\/www\.zomato\.com\/[a-z0-9-]+\/[a-z0-9-]+\/order\/?$/;
  return swiggy.test(url) || zomato.test(url) ? url : null;
}
export function outletName(link: string) {
  const parts = link.replace(/\/$/, "").split("/");
  const z = parts[2] === "www.zomato.com";
  const name = parts[z ? parts.length - 2 : parts.length - 1]
    .replace(/-rest\d+$/, "")
    .replaceAll("-", " ");
  return (z ? "Zomato" : "Swiggy") + " · " + name;
}
export type Saved = {
  name: string;
  amount: number;
  terms: string;
  at: number;
  link: string | null;
};
const key = "mealmath.saved.v1";
export function restore(): Saved[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list
      .filter(
        (x) =>
          x &&
          typeof x.name === "string" &&
          typeof x.terms === "string" &&
          Number.isSafeInteger(x.amount) &&
          x.amount >= 0 &&
          Number.isSafeInteger(x.at) &&
          (x.link === null ||
            (typeof x.link === "string" && outletLink(x.link) === x.link)),
      )
      .slice(0, 30);
  } catch {
    return [];
  }
}
export function persist(list: Saved[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
