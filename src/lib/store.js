// All business rules live here as pure functions, so they can be unit tested.
// Money is stored as integer paise to avoid floating point errors.

export const toPaise = (v) => Math.round(Number(v) * 100);
export const rupees = (p) => {
  const n = (p || 0) / 100;
  return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
};
export const MAX_PAISE = 100000000 * 100;
const MAX_QTY = 1000000;
const round3 = (n) => Math.round(n * 1000) / 1000;

// Local calendar date (not UTC), so "today" is correct in India.
export function dayKey(date = new Date()) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const emptyData = () => ({ version: 1, demo: false, customers: [], products: [], transactions: [] });

export class RuleError extends Error {
  constructor(code, params = {}) {
    super(code);
    this.code = code;
    this.params = params;
  }
}
const fail = (code, params) => { throw new RuleError(code, params); };

export function balanceOf(data, customerId) {
  return data.transactions.reduce((sum, t) => {
    if (t.customerId !== customerId) return sum;
    if (t.type === 'udhaar' || (t.type === 'sale' && t.mode === 'udhaar')) return sum + t.amount;
    if (t.type === 'payment') return sum - t.amount;
    return sum;
  }, 0);
}

export const totalOutstanding = (data) => data.customers.reduce((s, c) => s + balanceOf(data, c.id), 0);
export const salesOn = (data, key) =>
  data.transactions.filter((t) => t.type === 'sale' && dayKey(t.date) === key).reduce((s, t) => s + t.amount, 0);
export const isLow = (p) => p.stock <= p.threshold;
export const lowStock = (data) => data.products.filter(isLow);
export const newestFirst = (list) => [...list].sort((a, b) => new Date(b.date) - new Date(a.date));

function requireAmount(amount) {
  if (!Number.isInteger(amount) || amount <= 0 || amount > MAX_PAISE) fail('badAmount');
}
function requireQty(n, { allowZero = false } = {}) {
  if (!Number.isFinite(n) || n < 0 || (!allowZero && n === 0) || n > MAX_QTY) fail('badQty');
}
function requireDate(date) {
  const time = new Date(date).getTime();
  if (Number.isNaN(time)) fail('badDate');
  if (dayKey(date) > dayKey()) fail('futureDate');
}
const find = (list, id, code) => list.find((x) => x.id === id) || fail(code);
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function saveCustomer(data, input) {
  const name = (input.name || '').trim().replace(/\s+/g, ' ');
  const phone = (input.phone || '').trim();
  if (!name) fail('nameRequired');
  if (phone && !/^\+?[\d\s-]{7,15}$/.test(phone)) fail('badPhone');
  if (data.customers.some((c) => c.id !== input.id && sameName(c.name, name))) fail('duplicateName', { name });
  const record = { id: input.id || uid(), name, phone, alias: (input.alias || '').trim() };
  if (input.id) find(data.customers, input.id, 'noCustomer');
  const customers = input.id ? data.customers.map((c) => (c.id === input.id ? record : c)) : [...data.customers, record];
  return { ...data, customers };
}

export function deleteCustomer(data, id) {
  find(data.customers, id, 'noCustomer');
  if (data.transactions.some((t) => t.customerId === id)) fail('customerHasHistory');
  return { ...data, customers: data.customers.filter((c) => c.id !== id) };
}

export function saveProduct(data, input) {
  const name = (input.name || '').trim().replace(/\s+/g, ' ');
  if (!name) fail('nameRequired');
  if (data.products.some((p) => p.id !== input.id && sameName(p.name, name))) fail('duplicateName', { name });
  requireAmount(input.price);
  requireQty(input.stock, { allowZero: true });
  requireQty(input.threshold, { allowZero: true });
  const old = input.id ? find(data.products, input.id, 'noProduct') : null;
  const record = {
    id: input.id || uid(), name, unit: (input.unit || 'pcs').trim(), price: input.price,
    stock: round3(input.stock), threshold: round3(input.threshold), alias: (input.alias || '').trim(),
  };
  const products = old ? data.products.map((p) => (p.id === old.id ? record : p)) : [...data.products, record];
  const change = round3(record.stock - (old ? old.stock : 0));
  const transactions = change === 0 ? data.transactions : [...data.transactions, stockEntry(record, change)];
  return { ...data, products, transactions };
}

const stockEntry = (product, qty) => ({
  id: uid(), type: 'stock', productId: product.id, productName: product.name, unit: product.unit,
  qty, amount: 0, date: new Date().toISOString(),
});

export function deleteProduct(data, id) {
  find(data.products, id, 'noProduct');
  return { ...data, products: data.products.filter((p) => p.id !== id) };
}

export function adjustStock(data, productId, qty) {
  const product = find(data.products, productId, 'noProduct');
  if (!Number.isFinite(qty) || qty === 0 || Math.abs(qty) > MAX_QTY) fail('badQty');
  const stock = round3(product.stock + qty);
  if (stock < 0) fail('noStock', { name: product.name, stock: product.stock });
  return {
    ...data,
    products: data.products.map((p) => (p.id === productId ? { ...p, stock } : p)),
    transactions: [...data.transactions, stockEntry(product, qty)],
  };
}

// Return sold quantities to stock (sign = 1) or take them out (sign = -1).
function moveStock(products, items, sign) {
  return items.reduce((list, item) => {
    if (!item.productId) return list;
    const product = list.find((p) => p.id === item.productId);
    if (!product) {
      if (sign < 0 && !item.kept) fail('noProduct');
      return list; // product was deleted later; nothing to restock
    }
    const stock = round3(product.stock + sign * item.qty);
    if (stock < 0) fail('noStock', { name: product.name, stock: product.stock });
    return list.map((p) => (p.id === product.id ? { ...p, stock } : p));
  }, products);
}

function buildSale(data, input, old) {
  const mode = input.mode === 'udhaar' ? 'udhaar' : 'cash';
  if (mode === 'udhaar' && !input.customerId) fail('customerRequired');
  if (input.customerId) find(data.customers, input.customerId, 'noCustomer');
  const items = (input.items || []).map((item) => {
    requireQty(item.qty);
    // Lines already on the bill keep their original name and price.
    const before = old?.items.find((i) => i.productId === item.productId);
    const product = data.products.find((p) => p.id === item.productId);
    if (!before && !product) fail('noProduct');
    return {
      productId: item.productId, qty: round3(item.qty),
      name: before ? before.name : product.name,
      price: before ? before.price : product.price,
      kept: Boolean(before),
    };
  });
  if (new Set(items.map((i) => i.productId)).size !== items.length) fail('duplicateItem');
  const amount = items.length ? items.reduce((s, i) => s + Math.round(i.price * i.qty), 0) : input.amount;
  requireAmount(amount);
  return { mode, items, amount, customerId: input.customerId || null };
}

// A customer's balance must never go below zero (no accidental over-payment).
function checkBalances(next, ids) {
  ids.filter(Boolean).forEach((id) => {
    const balance = balanceOf(next, id);
    if (balance < 0) {
      const name = next.customers.find((c) => c.id === id)?.name || '';
      fail('overPayment', { name });
    }
  });
}

export function saveTransaction(data, input) {
  const old = input.id ? find(data.transactions, input.id, 'noTransaction') : null;
  const type = old ? old.type : input.type;
  if (!['sale', 'udhaar', 'payment'].includes(type)) fail('badType');
  const date = input.date || old?.date || new Date().toISOString();
  requireDate(date);

  let fields;
  let products = data.products;
  if (type === 'sale') {
    const sale = buildSale(data, input, old);
    if (old) products = moveStock(products, old.items, 1);
    products = moveStock(products, sale.items, -1);
    fields = { ...sale, items: sale.items.map(({ kept, ...item }) => item) };
  } else {
    requireAmount(input.amount);
    if (!input.customerId) fail('customerRequired');
    find(data.customers, input.customerId, 'noCustomer');
    fields = { amount: input.amount, customerId: input.customerId };
  }

  const record = { id: old?.id || uid(), type, date, note: (input.note || '').trim(), ...fields };
  const transactions = old
    ? data.transactions.map((t) => (t.id === old.id ? record : t))
    : [...data.transactions, record];
  const next = { ...data, products, transactions };
  checkBalances(next, [old?.customerId, record.customerId]);
  return next;
}

export function deleteTransaction(data, id) {
  const old = find(data.transactions, id, 'noTransaction');
  if (old.type === 'stock') fail('stockLocked');
  const products = old.type === 'sale' ? moveStock(data.products, old.items, 1) : data.products;
  const next = { ...data, products, transactions: data.transactions.filter((t) => t.id !== id) };
  checkBalances(next, [old.customerId]);
  return next;
}

export function isValidData(d) {
  return Boolean(d) && d.version === 1 && ['customers', 'products', 'transactions'].every((k) => Array.isArray(d[k]));
}
