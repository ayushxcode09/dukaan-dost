import { useApp } from '../context.js';
import { rupees, dayKey, salesOn, totalOutstanding, lowStock, balanceOf, newestFirst } from '../lib/store.js';
import TransactionTable from '../components/TransactionTable.jsx';
import WeekChart from '../components/WeekChart.jsx';
import { Empty } from '../components/ui.jsx';

function lastSevenDays(data) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const key = dayKey(date);
    const sum = (type) => data.transactions.filter((x) => x.type === type && dayKey(x.date) === key).reduce((s, x) => s + x.amount, 0);
    return { date, sales: salesOn(data, key), given: sum('udhaar') + data.transactions.filter((x) => x.type === 'sale' && x.mode === 'udhaar' && dayKey(x.date) === key).reduce((s, x) => s + x.amount, 0), received: sum('payment') };
  });
}

export default function Dashboard() {
  const { t, data, go, openAssistant } = useApp();
  const days = lastSevenDays(data);
  const low = lowStock(data);
  const dues = data.customers.map((c) => ({ ...c, due: balanceOf(data, c.id) })).filter((c) => c.due > 0).sort((a, b) => b.due - a.due).slice(0, 5);
  const stats = [
    { key: 'todaySales', value: rupees(salesOn(data, dayKey())), icon: '💰', page: 'sales' },
    { key: 'outstanding', value: rupees(totalOutstanding(data)), icon: '📒', page: 'customers' },
    { key: 'totalCustomers', value: data.customers.length, icon: '👥', page: 'customers' },
    { key: 'lowStockCount', value: low.length, icon: '📦', page: 'inventory' },
  ];
  const week = (field) => rupees(days.reduce((s, d) => s + d[field], 0));

  return (
    <>
      <section className="hero">
        <div><h2>{t('greeting')}</h2><p>“Ramesh ko 200 rupaye udhaar likh do”</p></div>
        <button className="btn accent big" onClick={openAssistant}>🎤 {t('speak')}</button>
      </section>
      <section className="stats">
        {stats.map((s) => (
          <button key={s.key} className="card stat" onClick={() => go(s.page)} data-testid={s.key}>
            <span className="stat-icon">{s.icon}</span><span>{t(s.key)}</span><strong>{s.value}</strong>
          </button>
        ))}
      </section>
      <section className="grid-2">
        <div className="card">
          <h3>{t('overview')}</h3>
          <div className="mini-stats">
            <div><span>{t('weekSales')}</span><b>{week('sales')}</b></div>
            <div><span>{t('weekGiven')}</span><b>{week('given')}</b></div>
            <div><span>{t('weekReceived')}</span><b>{week('received')}</b></div>
          </div>
          <WeekChart days={days} />
        </div>
        <div className="stack">
          <div className="card">
            <h3>{t('lowAlerts')}</h3>
            {low.length ? <ul className="list">{low.map((p) => <li key={p.id}><span>{p.name}</span><span className="pill warn">{p.stock} {p.unit}</span></li>)}</ul> : <Empty text={t('allGood')} />}
          </div>
          <div className="card">
            <h3>{t('topDues')}</h3>
            {dues.length ? <ul className="list">{dues.map((c) => <li key={c.id}><span>{c.name}</span><b>{rupees(c.due)}</b></li>)}</ul> : <Empty />}
          </div>
        </div>
      </section>
      <section className="card">
        <h3>{t('recent')}</h3>
        <TransactionTable rows={newestFirst(data.transactions).slice(0, 6)} readOnly />
      </section>
    </>
  );
}
