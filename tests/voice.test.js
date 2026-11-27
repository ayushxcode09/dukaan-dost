import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCommand } from '../src/lib/parser.js';
import { answerQuery, preview, toAction } from '../src/lib/assistant.js';
import { demoData } from '../src/lib/seed.js';
import { EXAMPLES, translate } from '../src/lib/i18n.js';
import * as s from '../src/lib/store.js';

const data = demoData();
const check = (command, expected) => {
  const result = parseCommand(command, data);
  for (const [key, value] of Object.entries(expected)) assert.deepEqual(result[key], value, `${command} -> ${JSON.stringify(result)}`);
};

test('the seven required Hinglish commands', () => {
  check('Ramesh ko 200 rupaye udhaar likh do.', { intent: 'udhaar', amount: 200, customerId: 'c1' });
  check('Aaj 500 ki sale hui.', { intent: 'quickSale', amount: 500 });
  check('Maggi ke 10 packet stock mein add karo.', { intent: 'addStock', qty: 10, productId: 'p1' });
  check('Ramesh ka kitna udhaar hai?', { intent: 'queryBalance', customerId: 'c1' });
  check('Aaj ki total sale kitni hai?', { intent: 'querySales' });
  check('Maggi ka stock kitna bacha hai?', { intent: 'queryStock', productId: 'p1' });
  check('Ramesh ne 100 rupaye de diye.', { intent: 'payment', amount: 100, customerId: 'c1' });
});

test('English commands', () => {
  check('Add 200 udhaar for Ramesh', { intent: 'udhaar', amount: 200, customerId: 'c1' });
  check('Today sale of 500', { intent: 'quickSale', amount: 500 });
  check('Add 10 packets of Maggi to stock', { intent: 'addStock', qty: 10, productId: 'p1' });
  check('How much does Ramesh owe?', { intent: 'queryBalance', customerId: 'c1' });
  check("What is Ramesh's balance?", { intent: 'queryBalance', customerId: 'c1' });
  check("What is today's total sales?", { intent: 'querySales' });
  check('How much Maggi stock is left?', { intent: 'queryStock', productId: 'p1' });
  check('Give Ramesh 200 credit', { intent: 'udhaar', amount: 200, customerId: 'c1' });
  check('Ramesh paid 100', { intent: 'payment', amount: 100, customerId: 'c1' });
  check('Add customer Suresh', { intent: 'addCustomer', name: 'Suresh' });
});

test('Hindi (Devanagari) speech output', () => {
  check('रमेश को 200 रुपये उधार लिख दो', { intent: 'udhaar', amount: 200, customerId: 'c1' });
  check('आज ५०० की सेल हुई', { intent: 'quickSale', amount: 500 });
  check('मैगी के 10 पैकेट स्टॉक में ऐड करो', { intent: 'addStock', qty: 10, productId: 'p1' });
  check('रमेश का कितना उधार है', { intent: 'queryBalance', customerId: 'c1' });
  check('आज की टोटल सेल कितनी है', { intent: 'querySales' });
  check('मैगी का स्टॉक कितना बचा है', { intent: 'queryStock', productId: 'p1' });
  check('रमेश ने 100 रुपये दे दिए', { intent: 'payment', amount: 100, customerId: 'c1' });
});

test('number words, other phrasing', () => {
  check('Sunita ko do sau pachaas rupaye udhaar do', { intent: 'udhaar', amount: 250, customerId: 'c2' });
  check('रमेश को दो हज़ार रुपये उधार दो', { intent: 'udhaar', amount: 2000 });
  check('Ramesh ne poora udhaar chuka diya', { intent: 'payment', full: true });
  check('Ramesh ne 200 ka udhaar liya', { intent: 'udhaar', amount: 200 });
  check('2 maggi bechi', { intent: 'itemSale', qty: 2, productId: 'p1' });
  check('namak ke 5 packet stock se kam karo', { intent: 'addStock', qty: -5, productId: 'p2' });
  check('Total udhaar kitna hai?', { intent: 'queryTotalUdhaar' });
});

test('unclear or unsafe commands never become writes', () => {
  const rejected = {
    'Ramesh ko udhaar mat likho 200': 'negative',
    'Ramesh ko 200 udhaar nahi likhna': 'negative',
    'Kal 500 ki sale hui': 'pastDate',
    'Ramesh ko 200 aur 300 udhaar likh do': 'manyNumbers',
    'Ramesh ko udhaar likh do': 'needAmount',
    'Mahesh ne 100 rupaye de diye': 'unknownCustomer',
    'Ramesh Gupta ne 100 rupaye de diye': 'unknownCustomer',
    'Colgate ke 10 packet stock mein add karo': 'unknownProduct',
    '2 colgate sold': 'unknownProduct',
    'Ramesh ko 100 rupaye de diye': 'unknown',
    'Ramesh 500': 'unknown',
    '200 udhaar likh do': 'needName',
    'Maine Ramesh se 500 udhaar liya': 'unclearDirection',
    'Ramesh ko 200 ka udhaar wapas kiya': 'unclearDirection',
    'Maine Ramesh ko 200 udhaar chukaya': 'unclearDirection',
    'Ramesh ne 200 udhaar manga': 'unclearDirection',
    'I paid Ramesh 100': 'unclearDirection',
    'मैंने रमेश से 500 उधार लिया': 'unclearDirection',
  };
  for (const [command, reason] of Object.entries(rejected)) check(command, { intent: 'error', reason });
});

test('similar names are not guessed', () => {
  let d = s.saveCustomer(demoData(), { name: 'Amit Kumar' });
  d = s.saveCustomer(d, { name: 'Amit Singh' });
  assert.equal(parseCommand('Amit ko 50 udhaar do', d).reason, 'ambiguousCustomer');
  assert.equal(parseCommand('Amit Singh ko 50 udhaar do', d).name, 'Amit Singh');
});

test('preview does not mutate; confirm applies once', () => {
  const before = JSON.stringify(data);
  const pending = preview(parseCommand('Ramesh ko 200 rupaye udhaar likh do', data), data);
  assert.equal(JSON.stringify(data), before);
  assert.equal(s.balanceOf(toAction(pending.command)(data), 'c1'), 75000);
  const added = preview(parseCommand('Mohan ko 50 udhaar do', data), data);
  assert.equal(added.warn, 'newCustomerWarn');
  assert.throws(() => preview(parseCommand('Ramesh ne 9999 rupaye de diye', data), data), (e) => e.code === 'overPayment');
});

test('queries and every example work in both languages', () => {
  assert.equal(answerQuery(parseCommand('Ramesh ka kitna udhaar hai?', data), data).params.amount, '₹550');
  for (const lang of ['en', 'hi']) {
    for (const example of EXAMPLES[lang]) {
      const cmd = parseCommand(example, data);
      assert.notEqual(cmd.intent, 'error', `${example} -> ${cmd.reason}`);
    }
  }
  assert.equal(translate('hi', 'save'), 'सेव करें');
});
