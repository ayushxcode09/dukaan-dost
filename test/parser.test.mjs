import { parse } from "../src/parser.js";
import { seed, apply, describe, answer, balance, todaySales } from "../src/store.js";
let s = seed(),
  fail = 0;
const ok = (n, c, x) => {
  if (!c) fail++;
  console.log(c ? "PASS" : "FAIL", n, c ? "" : JSON.stringify(x));
};
const I = (t) => parse(t, s);
const cases = [
  ["Aaj 10000 rupaye ki sale hui hai.", "sale"],
  ["Aaj 500 ki sale hui", "sale"],
  ["500 rupaye ka maal becha", "sale"],
  ["Record a cash sale of 500", "sale"],
  ["Today sale of 500", "sale"],
  ["Aaj 1000 rupaye ki bikri hui", "sale"],
  ["Ramesh ko 200 rupaye udhaar likho", "udhaar"],
  ["Ramesh ke naam 500 likh do", "udhaar"],
  ["Add 200 udhaar for Ramesh", "udhaar"],
  ["Ramesh ko 1000 ka udhaar diya", "udhaar"],
  ["Ramesh ko 200 udhaar do", "udhaar"],
  ["Ramesh ne 100 rupaye de diye", "payment"],
  ["Ramesh ne 100 diye", "payment"],
  ["Ramesh ka 100 payment aaya", "payment"],
  ["Ramesh paid 100", "payment"],
  ["Ramesh ne 500 chuka diye", "payment"],
  ["Maggi ke 10 packet stock mein add karo", "stockIn"],
  ["Maggi ke 10 packet aaye", "stockIn"],
  ["Maggi ka stock 10 badha do", "stockIn"],
  ["Add 10 packets of Maggi to stock", "stockIn"],
  ["Maggi ke 5 packet bech diye", "productSale"],
  ["Maggi ke 10 packet bache hain", "stockSet"],
  ["Ramesh ka kitna udhaar hai?", "query"],
  ["Ramesh kitne paise deta hai?", "query"],
  ["What is Ramesh's balance?", "query"],
  ["Aaj ki total sale kitni hai?", "query"],
  ["How much is today's total sales?", "query"],
  ["Maggi ka kitna stock bacha hai?", "query"],
  ["Maggi ka stock kitna hai?", "query"],
  ["Total outstanding udhaar kitna hai?", "query"],
  ["Ravi ko 300 udhaar do", "udhaar"],
  ["Ravi ne 100 diye", "error"],
  ["Ramesh ko udhaar do", "error"],
  ["Zzz ka stock badha do", "error"],
  ["namaste", "unknown"],
];
for (const [t, e] of cases) {
  const r = I(t);
  ok(t + " -> " + e, r.intent === e, r);
}
ok(
  "balance answer",
  answer(s, I("Ramesh ka kitna udhaar hai?")) === "Ramesh owes ₹800.",
  answer(s, I("Ramesh ka kitna udhaar hai?")),
);
ok(
  "new customer notice",
  describe(s, I("Ravi ko 300 udhaar do")).includes("NEW customer"),
);
const b0 = balance(s, "c1");
let r = apply(s, I("Ramesh ko 200 udhaar do"));
ok("udhaar +200", balance(r.state, "c1") === b0 + 200);
r = apply(r.state, parse("Ramesh ne 100 diye", r.state));
ok("payment -100", balance(r.state, "c1") === b0 + 100);
ok("overpay blocked", !!apply(r.state, parse("Ramesh ne 99999 diye", r.state)).error);
const t0 = todaySales(s);
r = apply(s, I("Aaj 10000 rupaye ki sale hui hai"));
ok(
  "cash sale +10000, udhaar unchanged",
  todaySales(r.state) === t0 + 10000 && balance(r.state, "c1") === b0,
);
r = apply(s, I("Maggi ke 5 packet bech diye"));
ok("product sale reduces stock", r.state.products[0].qty === 35);
ok("negative stock blocked", !!apply(s, I("Maggi ke 500 packet bech diye")).error);
r = apply(s, I("Maggi ke 10 packet aaye"));
ok("stock in", r.state.products[0].qty === 50);
console.log(fail ? fail + " FAILED" : "ALL PASSED");
process.exit(fail ? 1 : 0);
