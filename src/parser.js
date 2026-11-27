// Deterministic Hindi/Hinglish/English command parser. No React, no network.
const DEV = "०१२३४५६७८९";
export const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[०-९]/g, (c) => DEV.indexOf(c))
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/'s\b/g, "")
    .replace(/₹|\brs\b\.?|rupaye|rupay|rupees|rupee|रुपये/g, " ")
    .replace(/\?/g, " ? ")
    .replace(/[!.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const matchBy = (t, list) =>
  list.filter((i) =>
    i.name
      .toLowerCase()
      .split(/\s+/)
      .some((w) => w.length > 2 && new RegExp("(^| )" + esc(w) + "( |$)").test(t)),
  );
const STOP = /^(aaj|today|add|record|total|what|how|the|is)$/;
const guessName = (t) => {
  const m = t.match(
    /(?:^| )(?:for |aaj )?([a-z\u0900-\u097f]{3,}) (?:ko|ne|ke|ka|ki|paid|owes)\b/,
  );
  return m && !STOP.test(m[1]) ? m[1] : (t.match(/\bfor ([a-z]{3,})/) || [])[1] || null;
};
export const title = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());
export function parse(text, s) {
  const t = norm(text);
  if (!t) return { intent: "empty" };
  const W = (r) => r.test(t);
  const m = t.match(/\d+(\.\d+)?/);
  const n = m ? Number(m[0]) : null;
  const cs = matchBy(t, s.customers),
    ps = matchBy(t, s.products);
  if (cs.length > 1)
    return {
      intent: "ambiguous",
      options: cs.map((c) => ({ id: c.id, name: c.name })),
      text,
    };
  if (ps.length > 1)
    return {
      intent: "error",
      msg:
        "Multiple products match: " +
        ps.map((p) => p.name).join(", ") +
        ". Please be more specific.",
    };
  const c = cs[0],
    p = ps[0],
    nm = c ? null : guessName(t);
  if (
    n === null &&
    W(/\?|kitna|kitni|kitne|how much|what is|balance|total|outstanding/)
  ) {
    if (p && !W(/total sale|bikri/))
      return { intent: "query", kind: "stock", productId: p.id };
    if (!c && W(/outstanding|total.*(udhaar|udhar)|(udhaar|udhar).*total/))
      return { intent: "query", kind: "outstanding" };
    if (c || (nm && W(/udhaar|udhar|balance|paise|kitne/)))
      return c
        ? { intent: "query", kind: "balance", customerId: c.id }
        : { intent: "error", msg: `Customer "${title(nm)}" not found.` };
    if (W(/sale|bikri|becha/)) return { intent: "query", kind: "todaySales" };
    if (W(/udhaar|udhar/)) return { intent: "query", kind: "outstanding" };
  }
  const need = (what) => ({
    intent: "error",
    msg: `I understood this as ${what}, but could not find a number. Please say the amount, e.g. "500".`,
  });
  if (W(/udhaar|udhar|उधार|ke naam/)) {
    if (!c && !nm)
      return { intent: "error", msg: "Whose udhaar? Please say the customer name." };
    if (!n) return need("udhaar");
    return {
      intent: "udhaar",
      amount: n,
      customerId: c?.id,
      customerName: c ? c.name : title(nm),
    };
  }
  if (W(/\bne\b|paid|payment|chuka|jama/) && (c || nm)) {
    if (!n) return need("a payment");
    if (!c)
      return {
        intent: "error",
        msg: `Customer "${title(nm)}" not found, so no payment can be recorded.`,
      };
    return { intent: "payment", amount: n, customerId: c.id };
  }
  if (p && n && W(/bache|bacha|left|remaining/))
    return { intent: "stockSet", productId: p.id, qty: n };
  if (p && n && W(/bech|becha|sold|sale|bikri/))
    return { intent: "productSale", productId: p.id, qty: n };
  if (
    W(/aaye|aaya|add|badha|stock mein|received|stock/) &&
    (p || W(/stock|packet|piece/))
  ) {
    if (!p)
      return { intent: "error", msg: "Product not found. Add it in Inventory first." };
    if (!n) return need("a stock addition");
    return { intent: "stockIn", productId: p.id, qty: n };
  }
  if (W(/sale|bikri|becha|bech|sold|बिक्री/)) {
    if (!n) return need("a sale");
    return { intent: "sale", amount: n };
  }
  return { intent: "unknown" };
}
