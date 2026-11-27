import { useState } from 'react';
import { useApp } from '../context.js';
import { rupees, deleteTransaction, newestFirst } from '../lib/store.js';
import { Empty, MoneyForm } from './ui.jsx';
import SaleForm from './SaleForm.jsx';

export function describe(tx, data, t) {
  if (tx.type === 'stock') return `${tx.productName}: ${tx.qty > 0 ? '+' : ''}${tx.qty} ${tx.unit}`;
  const parts = [];
  if (tx.customerId) parts.push(data.customers.find((c) => c.id === tx.customerId)?.name || t('deleted'));
  if (tx.type === 'sale') {
    parts.push(tx.items.length ? tx.items.map((i) => `${i.name} × ${i.qty}`).join(', ') : t('quickSale'));
    if (tx.mode === 'udhaar') parts.push(t('onUdhaar'));
  }
  if (tx.note) parts.push(tx.note);
  return parts.join(' · ');
}

export default function TransactionTable({ rows, readOnly = false }) {
  const { t, data, lang, ask, run } = useApp();
  const [editing, setEditing] = useState(null);
  if (!rows.length) return <Empty />;
  const when = (iso) => new Date(iso).toLocaleString(lang === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', year: '2-digit', hour: 'numeric', minute: '2-digit' });
  return (
    <>
      <div className="table-wrap">
        <table>
          <thead><tr><th>{t('date')}</th><th>{t('type')}</th><th>{t('details')}</th><th className="num">{t('total')}</th>{!readOnly && <th>{t('actions')}</th>}</tr></thead>
          <tbody>
            {newestFirst(rows).map((tx) => (
              <tr key={tx.id}>
                <td className="nowrap">{when(tx.date)}</td>
                <td><span className={`pill ${tx.type}`}>{t(tx.type === 'stock' ? 'stockType' : tx.type)}</span></td>
                <td>{describe(tx, data, t)}</td>
                <td className="num">{tx.type === 'stock' ? '—' : rupees(tx.amount)}</td>
                {!readOnly && (
                  <td className="nowrap">
                    {tx.type !== 'stock' && (
                      <>
                        <button className="link" onClick={() => setEditing(tx)}>{t('edit')}</button>
                        <button className="link danger" onClick={() => ask(t('confirmDelete'), () => run((d) => deleteTransaction(d, tx.id), 'removed'))}>{t('delete')}</button>
                      </>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (editing.type === 'sale'
        ? <SaleForm initial={editing} onClose={() => setEditing(null)} />
        : <MoneyForm initial={editing} onClose={() => setEditing(null)} />)}
    </>
  );
}
