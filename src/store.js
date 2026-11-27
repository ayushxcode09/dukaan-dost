// Single source of truth for all financial/stock calculations.
const KEY = "dukaan-dost-v1",
  uid = () => Math.random().toString(36).slice(2, 9);
export const dayStart = (d = Date.now()) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return +x;
};
export const empty = () => ({ sample: false, customers: [], products: [], tx: [] });
export function seed() {
  const now = Date.now(),
    H = 36e5,
    D = 24 * H,
    s = empty();
  s.sample = true;
  s.customers = [
    { id: "c1", name: "Ramesh" },
    { id: "c2", name: "Sita Devi" },
    { id: "c3", name: "Mohan" },
  ];
  s.products = [
    {
      id: "p1",
      name: "Maggi",
      category: "Snacks",
      price: 14,
      qty: 40,
      unit: "packet",
      low: 10,
    },
    {
      id: "p2",
      name: "Atta",
      category: "Grocery",
      price: 45,
      qty: 8,
      unit: "kg",
      low: 10,
    },
    {
      id: "p3",
      name: "Chai Patti",
      category: "Grocery",
      price: 120,
      qty: 25,
      unit: "packet",
      low: 5,
    },
    {
      id: "p4",
      name: "Parle-G",
      category: "Snacks",
      price: 10,
      qty: 60,
      unit: "packet",
      low: 15,
    },
  ];
  const T = (t, type, amount, o = {}) =>
    s.tx.push({ id: uid(), ts: t, type, amount, ...o });
  [
    [6, 2400],
    [5, 3100],
    [4, 1800],
    [3, 2750],
    [2, 3300],
    [1, 2100],
  ].forEach(([d, a]) => T(now - d * D, "cash_sale", a));
  T(now - 5 * D, "udhaar", 1000, { customerId: "c1" });
  T(now - 3 * D, "payment", 250, { customerId: "c1" });
  T(now - 2 * D, "udhaar", 300, { customerId: "c2" });
  T(now - D, "udhaar", 450, { customerId: "c3" });
  T(now - 3 * H, "cash_sale", 1850);
  T(now - 2 * H, "cash_sale", 600, { productId: "p3", qty: 5 });
  T(now - H, "udhaar", 50, { customerId: "c1" });
  T(now - H / 2, "stock_in", 0, { productId: "p4", qty: 20 });
  return s;
}
export const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || seed();
  } catch {
    return seed();
  }
};
export const save = (s) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
};
export const balance = (s, id) =>
  s.tx.reduce(
    (b, t) =>
      t.customerId !== id
        ? b
        : t.type === "udhaar"
          ? b + t.amount
          : t.type === "payment"
            ? b - t.amount
            : b,
    0,
  );
export const outstanding = (s) => s.customers.reduce((a, c) => a + balance(s, c.id), 0);
export const salesOn = (s, day) =>
  s.tx.reduce(
    (a, t) =>
      t.type === "cash_sale" && t.ts >= day && t.ts < day + 864e5 ? a + t.amount : a,
    0,
  );
export const todaySales = (s) => salesOn(s, dayStart());
export const lowStock = (s) => s.products.filter((p) => p.qty <= p.low);
export function apply(s, a) {
  const st = structuredClone(s),
    ts = Date.now(),
    push = (type, amount, o = {}) => st.tx.push({ id: uid(), ts, type, amount, ...o });
  const p = st.products.find((x) => x.id === a.productId);
  if (
    ["sale", "udhaar", "payment"].includes(a.intent) &&
    !(a.amount > 0 && isFinite(a.amount))
  )
    return { error: "Amount must be greater than zero." };
  if (a.intent === "udhaar" || a.intent === "payment") {
    let c = st.customers.find((x) => x.id === a.customerId);
    if (!c) {
      if (a.intent === "payment") return { error: "Customer not found." };
      c = { id: uid(), name: a.customerName };
      st.customers.push(c);
    }
    const b = balance(st, c.id);
    if (a.intent === "payment" && a.amount > b)
      return { error: `${c.name} owes only ₹${b}. Payment cannot exceed the balance.` };
    push(a.intent, a.amount, { customerId: c.id });
  } else if (a.intent === "sale") push("cash_sale", a.amount);
  else if (["productSale", "stockIn", "stockOut", "stockSet"].includes(a.intent)) {
    if (!p) return { error: "Product not found." };
    if (!(a.qty >= 0) || !isFinite(a.qty)) return { error: "Invalid quantity." };
    const d =
      a.intent === "stockIn" ? a.qty : a.intent === "stockSet" ? a.qty - p.qty : -a.qty;
    if (p.qty + d < 0) return { error: `Only ${p.qty} ${p.unit} of ${p.name} in stock.` };
    p.qty += d;
    if (a.intent === "productSale")
      push("cash_sale", p.price * a.qty, { productId: p.id, qty: a.qty });
    else if (d !== 0)
      push(d > 0 ? "stock_in" : "stock_out", 0, { productId: p.id, qty: Math.abs(d) });
  } else return { error: "Unsupported action." };
  return { state: st };
}
export function describe(s, a) {
  const c = s.customers.find((x) => x.id === a.customerId),
    p = s.products.find((x) => x.id === a.productId),
    b = c ? balance(s, c.id) : 0;
  switch (a.intent) {
    case "udhaar":
      return c
        ? `Add ₹${a.amount} udhaar for ${c.name}. Balance after saving: ₹${b + a.amount}.`
        : `A NEW customer "${a.customerName}" will be created. Add ₹${a.amount} udhaar. Balance after saving: ₹${a.amount}.`;
    case "payment":
      return `Record ₹${a.amount} payment from ${c.name}. Balance after saving: ₹${b - a.amount}.`;
    case "sale":
      return `Record a cash sale of ₹${a.amount}.`;
    case "productSale":
      return `Sell ${a.qty} ${p.unit} of ${p.name} for ₹${p.price * a.qty} cash. Stock after: ${p.qty - a.qty}.`;
    case "stockIn":
      return `Add ${a.qty} ${p.unit} to ${p.name}. Stock after: ${p.qty + a.qty}.`;
    case "stockSet":
      return `Set ${p.name} stock to ${a.qty} ${p.unit} (now ${p.qty}).`;
  }
}
export function answer(s, a) {
  if (a.kind === "todaySales") return `Today's total sales: ₹${todaySales(s)}.`;
  if (a.kind === "outstanding") return `Total outstanding udhaar: ₹${outstanding(s)}.`;
  if (a.kind === "balance") {
    const c = s.customers.find((x) => x.id === a.customerId);
    return `${c.name} owes ₹${balance(s, c.id)}.`;
  }
  const p = s.products.find((x) => x.id === a.productId);
  return `${p.name}: ${p.qty} ${p.unit} in stock.`;
}
