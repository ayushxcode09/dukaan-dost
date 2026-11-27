import { useApp } from '../context.js';
import TransactionTable from '../components/TransactionTable.jsx';
import Filters, { useFilters } from '../components/Filters.jsx';

export default function History() {
  const { t, data } = useApp();
  const state = useFilters(data.transactions);
  return (
    <>
      <Filters state={state} allLabel={t('allTypes')} kinds={[['sale', 'sale'], ['udhaar', 'udhaar'], ['payment', 'payment'], ['stock', 'stockType']]} />
      <div className="card"><TransactionTable rows={state.filtered} /></div>
    </>
  );
}
