import { emptyData } from './store.js';

// Clearly labelled sample data so the app can be tried immediately.
export function demoData(now = new Date()) {
  const at = (daysAgo, hour) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(hour, 0, 0, 0);
    return new Date(Math.min(d.getTime(), now.getTime())).toISOString();
  };
  const customer = (id, name, phone, alias) => ({ id, name, phone, alias });
  const product = (id, name, unit, price, stock, threshold, alias) =>
    ({ id, name, unit, price: price * 100, stock, threshold, alias });
  const sale = (id, rs, daysAgo, hour) =>
    ({ id, type: 'sale', mode: 'cash', items: [], amount: rs * 100, customerId: null, note: '', date: at(daysAgo, hour) });
  const money = (id, type, customerId, rs, daysAgo) =>
    ({ id, type, customerId, amount: rs * 100, note: '', date: at(daysAgo, 11) });

  return {
    ...emptyData(),
    demo: true,
    customers: [
      customer('c1', 'Ramesh', '9876500001', 'रमेश'),
      customer('c2', 'Sunita', '9876500002', 'सुनीता'),
      customer('c3', 'Imran', '', 'इमरान'),
    ],
    products: [
      product('p1', 'Maggi', 'packet', 14, 40, 10, 'मैगी'),
      product('p2', 'Tata Salt', 'packet', 28, 6, 8, 'namak, नमक'),
      product('p3', 'Sugar', 'kg', 45, 25, 5, 'chini, cheeni, चीनी'),
      product('p4', 'Parle-G', 'packet', 10, 4, 12, 'parle, पारले'),
    ],
    transactions: [
      sale('t1', 1240, 6, 18), sale('t2', 980, 5, 18), sale('t3', 1560, 4, 18), sale('t4', 870, 3, 18),
      sale('t5', 1725, 2, 18), sale('t6', 1390, 1, 18), sale('t7', 640, 0, 9),
      money('t8', 'udhaar', 'c1', 750, 4), money('t9', 'payment', 'c1', 200, 2),
      money('t10', 'udhaar', 'c2', 430, 1), money('t11', 'udhaar', 'c3', 1200, 3),
    ],
  };
}
