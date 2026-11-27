import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as s from '../src/lib/store.js';
import { demoData } from '../src/lib/seed.js';

const stockOf = (d, id) => d.products.find((p) => p.id === id).stock;
const lastId = (d) => d.transactions.at(-1).id;
const code = (c) => (e) => e.code === c;

test('udhaar, partial and full payment', () => {
  let d = demoData();
  assert.equal(s.balanceOf(d, 'c1'), 55000);
  d = s.saveTransaction(d, { type: 'udhaar', customerId: 'c1', amount: 20000 });
  d = s.saveTransaction(d, { type: 'payment', customerId: 'c1', amount: 10000 });
  assert.equal(s.balanceOf(d, 'c1'), 65000);
  d = s.saveTransaction(d, { type: 'payment', customerId: 'c1', amount: 65000 });
  assert.equal(s.balanceOf(d, 'c1'), 0);
});

test('paise add up exactly', () => {
  let d = s.saveCustomer(s.emptyData(), { name: 'A' });
  const customerId = d.customers[0].id;
  for (const v of [0.1, 0.2]) d = s.saveTransaction(d, { type: 'udhaar', customerId, amount: s.toPaise(v) });
  assert.equal(s.balanceOf(d, customerId), 30);
});

test('over-payment is rejected on add, edit and delete', () => {
  let d = demoData();
  assert.throws(() => s.saveTransaction(d, { type: 'payment', customerId: 'c1', amount: 55001 }), code('overPayment'));
  assert.throws(() => s.deleteTransaction(d, 't8'), code('overPayment'));
  assert.throws(() => s.saveTransaction(d, { id: 't8', customerId: 'c1', amount: 100 }), code('overPayment'));
  d = s.saveTransaction(d, { id: 't8', customerId: 'c1', amount: 80000 });
  assert.equal(s.balanceOf(d, 'c1'), 60000);
  d = s.deleteTransaction(d, 't9');
  assert.equal(s.balanceOf(d, 'c1'), 80000);
});

test('multi-product sale: total, stock, edit, delete', () => {
  const start = demoData();
  let d = s.saveTransaction(start, { type: 'sale', items: [{ productId: 'p1', qty: 3 }, { productId: 'p3', qty: 1.5 }] });
  const id = lastId(d);
  assert.equal(d.transactions.at(-1).amount, 3 * 1400 + 6750);
  assert.equal(stockOf(d, 'p1'), 37);
  assert.equal(stockOf(d, 'p3'), 23.5);
  d = s.saveTransaction(d, { id, items: [{ productId: 'p1', qty: 5 }] });
  assert.equal(stockOf(d, 'p1'), 35);
  assert.equal(stockOf(d, 'p3'), 25);
  d = s.deleteTransaction(d, id);
  assert.equal(stockOf(d, 'p1'), 40);
});

test('credit sale adds to udhaar and today sales', () => {
  const start = demoData();
  const d = s.saveTransaction(start, { type: 'sale', mode: 'udhaar', customerId: 'c2', items: [{ productId: 'p1', qty: 2 }] });
  assert.equal(s.balanceOf(d, 'c2'), 43000 + 2800);
  assert.equal(s.salesOn(d, s.dayKey()), s.salesOn(start, s.dayKey()) + 2800);
});

test('invalid input never changes data', () => {
  const d = demoData();
  assert.throws(() => s.saveTransaction(d, { type: 'sale', items: [{ productId: 'p2', qty: 7 }] }), code('noStock'));
  assert.throws(() => s.saveTransaction(d, { type: 'sale', mode: 'udhaar', amount: 100 }), code('customerRequired'));
  assert.throws(() => s.saveTransaction(d, { type: 'udhaar', customerId: 'c1', amount: -5 }), code('badAmount'));
  assert.throws(() => s.saveTransaction(d, { type: 'sale', amount: 100, date: '2999-01-01' }), code('futureDate'));
  assert.throws(() => s.adjustStock(d, 'p2', -100), code('noStock'));
  assert.throws(() => s.saveCustomer(d, { name: ' ramesh ' }), code('duplicateName'));
  assert.throws(() => s.deleteCustomer(d, 'c1'), code('customerHasHistory'));
  assert.deepEqual(d.products, demoData().products);
});

test('product CRUD, low stock and history', () => {
  let d = s.saveProduct(s.emptyData(), { name: 'Soap', price: 3000, stock: 10, threshold: 3 });
  const { id } = d.products[0];
  d = s.adjustStock(d, id, -7);
  assert.equal(s.lowStock(d).length, 1);
  d = s.saveProduct(d, { ...d.products[0], stock: 20 });
  assert.equal(d.transactions.filter((t) => t.type === 'stock').length, 3);
  d = s.saveTransaction(d, { type: 'sale', items: [{ productId: id, qty: 1 }] });
  const saleId = lastId(d);
  d = s.deleteProduct(d, id);
  assert.equal(d.products.length, 0);
  d = s.deleteTransaction(d, saleId); // still deletable after the product is gone
  assert.ok(!d.transactions.some((t) => t.id === saleId));
});
