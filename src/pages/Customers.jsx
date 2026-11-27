import { useState } from 'react';
import { useApp } from '../context.js';
import { rupees, balanceOf, totalOutstanding, saveCustomer, deleteCustomer } from '../lib/store.js';
import { Modal, Field, FormActions, MoneyForm, Empty } from '../components/ui.jsx';
import TransactionTable from '../components/TransactionTable.jsx';

function CustomerForm({ initial, onClose }) {
  const { t, run } = useApp();
  const [form, setForm] = useState({ name: '', phone: '', alias: '', ...initial });
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const submit = (e) => { e.preventDefault(); if (run((d) => saveCustomer(d, form))) onClose(); };
  return (
    <Modal title={initial.id ? t('editCustomer') : t('addCustomer')} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label={t('name')}><input {...bind('name')} autoFocus maxLength={60} /></Field>
        <Field label={t('phone')}><input {...bind('phone')} inputMode="tel" /></Field>
        <Field label={t('alias')}><input {...bind('alias')} maxLength={80} /></Field>
        <FormActions onCancel={onClose} />
      </form>
    </Modal>
  );
}

export default function Customers() {
  const { t, data, run, ask } = useApp();
  const [query, setQuery] = useState('');
  const [selectedId, setSelected] = useState(null);
  const [customerForm, setCustomerForm] = useState(null);
  const [moneyForm, setMoneyForm] = useState(null);
  const q = query.trim().toLowerCase();
  const list = data.customers.filter((c) => `${c.name} ${c.alias} ${c.phone}`.toLowerCase().includes(q));
  const selected = data.customers.find((c) => c.id === selectedId);

  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder={t('searchCustomer')} aria-label={t('searchCustomer')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn accent" onClick={() => setCustomerForm({})}>+ {t('addCustomer')}</button>
        <button className="btn primary" onClick={() => setMoneyForm({ type: 'udhaar', customerId: selected?.id })}>{t('giveUdhaar')}</button>
        <button className="btn ghost" onClick={() => setMoneyForm({ type: 'payment', customerId: selected?.id })}>{t('getPayment')}</button>
      </div>
      <p className="summary">{t('outstanding')}: <b>{rupees(totalOutstanding(data))}</b></p>
      <div className="split">
        <div className="card">
          {!list.length && <Empty />}
          <ul className="people">
            {list.map((c) => (
              <li key={c.id}>
                <button className={c.id === selectedId ? 'active' : ''} onClick={() => setSelected(c.id)}>
                  <span className="avatar">{c.name[0].toUpperCase()}</span>
                  <span><b>{c.name}</b><small>{c.phone}</small></span>
                  <strong className={balanceOf(data, c.id) ? 'due' : ''}>{rupees(balanceOf(data, c.id))}</strong>
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="card">
          {selected ? (
            <>
              <div className="detail-head">
                <div><h3>{selected.name}</h3><p>{t('balance')}: <strong data-testid="balance">{rupees(balanceOf(data, selected.id))}</strong></p></div>
                <div>
                  <button className="link" onClick={() => setCustomerForm(selected)}>{t('edit')}</button>
                  <button className="link danger" onClick={() => ask(t('confirmDelete'), () => run((d) => deleteCustomer(d, selected.id), 'removed'))}>{t('delete')}</button>
                </div>
              </div>
              <h4>{t('ledger')}</h4>
              <TransactionTable rows={data.transactions.filter((x) => x.customerId === selected.id)} />
            </>
          ) : <Empty text={t('selectCustomer')} />}
        </div>
      </div>
      {customerForm && <CustomerForm initial={customerForm} onClose={() => setCustomerForm(null)} />}
      {moneyForm && <MoneyForm initial={moneyForm} onClose={() => setMoneyForm(null)} />}
    </>
  );
}
