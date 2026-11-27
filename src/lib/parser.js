// Local rule-based command parser. No AI API and no network calls.
// It only *describes* what the user asked for; nothing is saved here.
import { tokenize, soundKey } from './text.js';

const UNITS = {
  zero: 0, ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4, paanch: 5, panch: 5, five: 5,
  chhah: 6, chhe: 6, six: 6, saat: 7, seven: 7, aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10, eleven: 11,
  barah: 12, twelve: 12, pandrah: 15, fifteen: 15, bees: 20, twenty: 20, pachees: 25, pacchis: 25, tees: 30, thirty: 30,
  chalis: 40, chaalis: 40, forty: 40, pachas: 50, pachaas: 50, fifty: 50, saath: 60, sixty: 60, sattar: 70, seventy: 70,
  assi: 80, eighty: 80, nabbe: 90, ninety: 90, dedh: 1.5, dhai: 2.5,
};
const SCALES = { sau: 100, hundred: 100, hazaar: 1000, hazar: 1000, thousand: 1000, lakh: 100000 };
const COUNTABLE = /^(rupaye|rupay|rupees|rupee|rupya|packet|packets|kilo|kg|piece|pieces|pcs|litre|liter|bottle|bottles|dozen)$/;

// Finds numbers written as digits or words, e.g. "do sau pachaas" = 250.
export function findNumbers(tokens) {
  const found = [];
  let i = 0;
  while (i < tokens.length) {
    let total = 0;
    let current = 0;
    let used = 0;
    let j = i;
    for (; j < tokens.length; j += 1) {
      const t = tokens[j];
      const next = tokens[j + 1];
      if (/^-?\d+(\.\d+)?$/.test(t)) {
        if (used) break;
        current = Number(t);
      } else if (t in UNITS) {
        // "do" also means "give" and "saath" means "with": require number context.
        if (t === 'do' && !(next in SCALES) && !COUNTABLE.test(next || '')) break;
        if (t === 'saath' && !COUNTABLE.test(next || '') && !used) break;
        if (used && current % 100 !== 0) break;
        current += UNITS[t];
      } else if (t in SCALES) {
        if (SCALES[t] >= 1000) { total += (current || 1) * SCALES[t]; current = 0; }
        else current = (current || 1) * SCALES[t];
      } else break;
      used += 1;
    }
    if (used) { found.push({ value: total + current, start: i, end: j }); i = j; }
    else i += 1;
  }
  return found;
}

const FILLER = new Set(('aaj today please pls kripya mera meri mere hamare total kul kitna kitni kitne udhaar udhar credit ' +
  'rupaye rupees rupee rupay sale sales bikri stock payment balance baaki baki new naya naye customer grahak add jodo ' +
  'likh likho karo kar do de diye diya hai hain the a an of to for from and mein me abhi bhi aur record write give gave ' +
  'maine humne is ye yeh how much does what show paid pays pay owes owe received got entry khata account named naam').split(' '));

const has = (text, pattern) => new RegExp(`\\b(${pattern})\\b`).test(text);

// Product match: full name or alias first, then a single distinctive word.
export function matchProducts(tokens, products) {
  const line = ` ${tokens.map(soundKey).join(' ')} `;
  const keysOf = (p) => [p.name, ...(p.alias || '').split(',')]
    .map((n) => tokenize(n).map(soundKey).join(' ')).filter(Boolean);
  const full = products.filter((p) => keysOf(p).some((k) => line.includes(` ${k} `)));
  if (full.length) {
    // Prefer "Maggi Masala" over "Maggi" when both are present in the sentence.
    return full.filter((p) => !full.some((o) => o !== p &&
      keysOf(o).some((ok) => keysOf(p).some((k) => ok !== k && ` ${ok} `.includes(` ${k} `) && line.includes(` ${ok} `)))));
  }
  return products.filter((p) => keysOf(p).some((k) =>
    k.split(' ').some((w) => w.length > 2 && !FILLER.has(w) && line.includes(` ${w} `))));
}

const isNameWord = (t) => !FILLER.has(t) && !(t in SCALES) && !/^-?[\d.]+$/.test(t) && !(t in UNITS && t !== 'saath');

// Pull out the words that name the customer, based on sentence position.
export function extractName(tokens) {
  const collect = (from, step) => {
    const words = [];
    for (let i = from; i >= 0 && i < tokens.length && isNameWord(tokens[i]) && !/^(ko|ne|ka|ki|ke|se)$/.test(tokens[i]); i += step) {
      if (step > 0) words.push(tokens[i]); else words.unshift(tokens[i]);
    }
    return words.join(' ');
  };
  // Hinglish: "<name> ko / ne / ka / se"
  for (let i = 1; i < tokens.length; i += 1) {
    if (/^(ko|ne|ka|ke|ki|se)$/.test(tokens[i])) {
      const name = collect(i - 1, -1);
      if (name) return name;
    }
  }
  // English: "... for <name>", "from <name>", "to <name>"
  for (let i = 0; i < tokens.length - 1; i += 1) {
    if (/^(for|from|to|does|give|customer|grahak)$/.test(tokens[i])) {
      const name = collect(i + 1, 1);
      if (name) return name;
    }
  }
  // English: "<name> paid 100" or "<name> balance"
  const verb = tokens.findIndex((t) => /^(paid|pays|owes|balance|udhaar|udhar|returned|gave|took)$/.test(t));
  if (verb > 0) {
    const name = collect(verb - 1, -1);
    if (name) return name;
  }
  return '';
}

// Never guesses: a partial name that fits two customers returns both.
export function matchCustomers(name, customers) {
  if (!name) return [];
  const wanted = tokenize(name).filter((w) => !/^(ji|bhai)$/.test(w)).map(soundKey);
  if (!wanted.length) return [];
  const variants = (c) => [c.name, ...(c.alias || '').split(',')]
    .map((n) => tokenize(n).filter((w) => !/^(ji|bhai)$/.test(w)).map(soundKey)).filter((v) => v.length);
  const exact = customers.filter((c) => variants(c).some((v) => v.join(' ') === wanted.join(' ')));
  if (exact.length) return exact;
  return customers.filter((c) => variants(c).some((v) => wanted.every((w) => v.includes(w))));
}

const titleCase = (s) => s.replace(/\b[a-z]/g, (c) => c.toUpperCase());
const problem = (reason, extra = {}) => ({ intent: 'error', reason, ...extra });

export function parseCommand(input, data) {
  const tokens = tokenize(input);
  const text = tokens.join(' ');
  if (!text) return problem('empty');
  if (has(text, 'nahi|nahin|mat|not|dont|never|cancel|na karo')) return problem('negative');

  const numbers = findNumbers(tokens);
  const isUdhaar = has(text, 'udhaa?r|udhari|credit|owes?|baa?ki|balance|khata');

const isSale = has(text, 'sales?|sel|sell|bikri|becha|beche|bechi|bika|bike|biki|sold');
  const isStock = has(text, 'stock|inventory|maal');
  const isQuestion = has(text, 'kitn[aei]|how much|how many|what|kya hai|batao|show|dikhao|check') || /[?？]\s*$/.test(input);
  const yesterday = has(text, 'kal|yesterday');
  const products = matchProducts(tokens, data.products);
  const name = extractName(tokens);
  const customers = matchCustomers(name, data.customers);

  const withCustomer = (result, { allowNew = false } = {}) => {
    if (customers.length > 1) return problem('ambiguousCustomer', { options: customers.map((c) => c.name) });
    if (customers.length === 1) return { ...result, customerId: customers[0].id, name: customers[0].name };
    if (!name) return problem('needName');
    if (allowNew) return { ...result, customerId: null, name: titleCase(name), isNewCustomer: true };
    return problem('unknownCustomer', { name: titleCase(name) });
  };
  const withProduct = (result) => {
    if (products.length > 1) return problem('ambiguousProduct', { options: products.map((p) => p.name) });
    if (!products.length) return problem('unknownProduct');
    return { ...result, productId: products[0].id };
  };

  // 1. Questions only read data.
  if (isQuestion) {
    if (isSale) return { intent: 'querySales', yesterday };
    if (isStock || (products.length && !isUdhaar)) {
      if (!products.length && has(text, 'kam|low')) return { intent: 'queryLowStock' };
      return withProduct({ intent: 'queryStock' });
    }
    if (isUdhaar) {
      if (!name) return { intent: 'queryTotalUdhaar' };
      return withCustomer({ intent: 'queryBalance' });
    }
    return problem('unknown');
  }

  if (yesterday) return problem('pastDate');

  // Wrong direction or only a request: the app tracks money customers owe the shop.
  const iAmActor = has(text, 'maine|humne|hamne') || /^(i|we|paid)\b/.test(text);
  const returning = has(text, 'wapas|chuka\\w*|lauta\\w*');
  if (has(text, 'manga|maanga|mangta|mangi|mange|maang\\w*|chahiye|chahta|asked|wants?') ||
      (iAmActor && has(text, 'se') && has(text, 'liya|liye')) ||
      (iAmActor && has(text, 'ko') && (returning || has(text, 'payment'))) ||
      (returning && has(text, 'ko') && !has(text, 'ne|se')) ||
      /^(i|we) (paid|borrowed|took)\b|^paid\b|\bborrowed from\b/.test(text)) {
    return problem('unclearDirection');
  }
  if (numbers.some((n) => n.value <= 0)) return problem('badNumber');

  // 2. New customer
  if (has(text, 'customer|grahak') && has(text, 'add|new|naya|jodo|banao|create') && !numbers.length) {
    if (!name) return problem('needName');
    return { intent: 'addCustomer', name: titleCase(name) };
  }

  const one = (result, missing) => {
    if (!numbers.length) return problem(missing);
    if (numbers.length > 1) return problem('manyNumbers');
    return result(numbers[0].value);
  };

  // 3. Stock changes
  const removing = has(text, 'ghata\\w*|kam|remove|minus|nikal\\w*|reduce|hatao');
  const adding = has(text, 'add|jod\\w*|daal\\w*|dal|badha\\w*|aaya|aaye|restock|increase');
  if (!isUdhaar && !isSale && (isStock || (products.length && adding))) {
    if (!adding && !removing) return problem('unknown');
    if (adding && removing) return problem('unknown');
    if (has(text, 'rupaye|rupees|rupee')) return problem('unknown');
    return one((qty) => withProduct({ intent: 'addStock', qty: removing ? -qty : qty }), 'needQty');
  }

  // 4. Payment received from a customer
  const gaveBack = has(text, 'jama|chuka\\w*|wapas|lauta\\w*|paid|pays|returned|repaid|received|mile|mila|payment');
  const customerGave = has(text, 'ne') && has(text, 'diye|diya|di') && !has(text, 'udhaa?r (diya|diye)');
  const tookCredit = isUdhaar && has(text, 'liya|liye|le gaya|took');
  if (!isSale && !tookCredit && (gaveBack || customerGave)) {
    if (!numbers.length && has(text, 'poora|pura|saara|sara|full|all')) {
      return withCustomer({ intent: 'payment', full: true });
    }
    return one((amount) => withCustomer({ intent: 'payment', amount }), 'needAmount');
  }

  // 5. Udhaar given
  if (isUdhaar && !isSale) {
    return one((amount) => withCustomer({ intent: 'udhaar', amount }, { allowNew: true }), 'needAmount');
  }

  // 6. Sales: either named products with quantities, or a plain amount
  if (isSale) {
    if (isUdhaar) return problem('creditSale');
    if (products.length) {
      if (products.length > 1 || numbers.length !== 1) return problem('useSaleForm');
      const money = COUNTABLE.test(tokens[numbers[0].end] || '') && /^rup/.test(tokens[numbers[0].end]);
      if (money || has(text, 'ki sale|ki bikri')) return problem('useSaleForm');
      return { intent: 'itemSale', productId: products[0].id, qty: numbers[0].value };
    }
    return one((amount) => {
      // A bare "2 sold" with an unknown item must not become a ₹2 sale.
      const { start, end } = numbers[0];
      const saysMoney = /^(rup|ki$|ka$|sale|bikri)/.test(tokens[end] || '') || /^(sale|sales|bikri|of|rupaye|was|is)$/.test(tokens[start - 1] || '');
      return saysMoney ? { intent: 'quickSale', amount } : problem('unknownProduct');
    }, 'needAmount');
  }

  return problem('unknown');
}
