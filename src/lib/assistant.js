// Connects a parsed command to answers and to confirmed data changes.
import { balanceOf, totalOutstanding, salesOn, lowStock, dayKey, rupees, saveCustomer, saveTransaction, adjustStock, toPaise } from './store.js';

const QUERIES = ['queryBalance', 'queryTotalUdhaar', 'querySales', 'queryStock', 'queryLowStock'];

export function answerQuery(cmd, data, now = new Date()) {
  if (!QUERIES.includes(cmd.intent)) return null;
  if (cmd.intent === 'queryBalance') return { key: 'qBalance', params: { name: cmd.name, amount: rupees(balanceOf(data, cmd.customerId)) }, page: 'customers' };
  if (cmd.intent === 'queryTotalUdhaar') return { key: 'qTotalUdhaar', params: { amount: rupees(totalOutstanding(data)) }, page: 'customers' };
  if (cmd.intent === 'querySales') {
    const day = new Date(now);
    if (cmd.yesterday) day.setDate(day.getDate() - 1);
    return { key: cmd.yesterday ? 'qSalesY' : 'qSales', params: { amount: rupees(salesOn(data, dayKey(day))) }, page: 'sales' };
  }
  if (cmd.intent === 'queryLowStock') {
    const list = lowStock(data).map((p) => `${p.name} (${p.stock})`).join(', ') || '0';
    return { key: 'qLow', params: { list }, page: 'inventory' };
  }
  const p = data.products.find((x) => x.id === cmd.productId);
  return { key: 'qStock', params: { name: p.name, stock: p.stock, unit: p.unit }, page: 'inventory' };
}

// Build the function that performs a write. It runs only after the user confirms.
export function toAction(cmd) {
  switch (cmd.intent) {
    case 'addCustomer': return (d) => saveCustomer(d, { name: cmd.name });
    case 'udhaar': return (d) => {
      let next = d;
      let id = cmd.customerId;
      if (cmd.isNewCustomer) {
        next = saveCustomer(d, { name: cmd.name });
        id = next.customers.at(-1).id;
      }
      return saveTransaction(next, { type: 'udhaar', customerId: id, amount: toPaise(cmd.amount) });
    };
    case 'payment': return (d) => saveTransaction(d, { type: 'payment', customerId: cmd.customerId, amount: toPaise(cmd.amount) });
    case 'quickSale': return (d) => saveTransaction(d, { type: 'sale', items: [], amount: toPaise(cmd.amount) });
    case 'itemSale': return (d) => saveTransaction(d, { type: 'sale', items: [{ productId: cmd.productId, qty: cmd.qty }] });
    case 'addStock': return (d) => adjustStock(d, cmd.productId, cmd.qty);
    default: return null;
  }
}

// Describe a write for the confirmation card, after dry-running it for errors.
export function preview(cmd, data) {
  let command = cmd;
  if (cmd.intent === 'payment' && cmd.full) command = { ...cmd, amount: balanceOf(data, cmd.customerId) / 100 };
  const next = toAction(command)(data); // throws RuleError when the change is not allowed
  const lines = [];
  const params = { name: command.name };
  if (['udhaar', 'payment', 'quickSale'].includes(command.intent)) params.amount = rupees(toPaise(command.amount));
  let key = { udhaar: 'cUdhaar', payment: 'cPayment', quickSale: 'cQuickSale', addCustomer: 'cAddCustomer' }[command.intent];
  if (command.productId) {
    const p = next.products.find((x) => x.id === command.productId);
    Object.assign(params, { name: p.name, unit: p.unit, qty: Math.abs(command.qty), after: p.stock });
    if (command.intent === 'itemSale') { key = 'cItemSale'; params.amount = rupees(next.transactions.at(-1).amount); }
    else key = command.qty > 0 ? 'cAddStock' : 'cCutStock';
  }
  lines.push({ key, params });
  if (['udhaar', 'payment'].includes(command.intent)) {
    const id = command.customerId || next.customers.at(-1).id;
    lines.push({ key: 'afterBalance', params: { amount: rupees(balanceOf(next, id)) } });
  }
  const page = { udhaar: 'customers', payment: 'customers', addCustomer: 'customers', quickSale: 'sales', itemSale: 'sales', addStock: 'inventory' }[command.intent];
  return { command, lines, page, warn: command.isNewCustomer ? 'newCustomerWarn' : null };
}
