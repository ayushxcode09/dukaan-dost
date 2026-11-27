import { useState } from 'react';
import { useApp } from '../context.js';
import { rupees, dayKey, salesOn } from '../lib/store.js';
import SaleForm from '../components/SaleForm.jsx';
import TransactionTable from '../components/TransactionTable.jsx';
import Filters, { useFilters } from '../components/Filters.jsx';

export default function Sales() {
  const { t, data } = useApp();
  const [creating, setCreating] = useState(false);
  const state = useFilters(data.transactions.filter((x) => x.type === 'sale'));
  const shownTotal = state.filtered.reduce((s, x) => s + x.amount, 0);
  return (
    <>
      <div className="toolbar spread">
        <p className="summary">{t('todaySales')}: <b>{rupees(salesOn(data, dayKey()))}</b> · {t('daily')}: <b>{rupees(shownTotal)}</b></p>
        <button className="btn accent" onClick={() => setCreating(true)}>+ {t('newSale')}</button>
      </div>
      <Filters state={state} allLabel={t('allModes')} kinds={[['cash', 'cash'], ['udhaar', 'onUdhaar']]} />
      <div className="card"><TransactionTable rows={state.filtered} /></div>
      {creating && <SaleForm onClose={() => setCreating(false)} />}
    </>
  );
}
