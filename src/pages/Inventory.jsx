import { useState } from 'react';
import { useApp } from '../context.js';
import { rupees, isLow, saveProduct, deleteProduct, adjustStock, toPaise } from '../lib/store.js';
import { Modal, Field, FormActions, Empty } from '../components/ui.jsx';

const toNumber = (v) => (String(v).trim() === '' ? NaN : Number(v));

function ProductForm({ initial, onClose }) {
  const { t, run } = useApp();
  const [form, setForm] = useState({
    name: initial.name || '', alias: initial.alias || '', unit: initial.unit || 'packet',
    price: initial.id ? String(initial.price / 100) : '', stock: initial.id ? String(initial.stock) : '', threshold: initial.id ? String(initial.threshold) : '5',
  });
  const bind = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }) });
  const submit = (e) => {
    e.preventDefault();
    const ok = run((d) => saveProduct(d, { ...form, id: initial.id, price: toPaise(form.price), stock: toNumber(form.stock), threshold: toNumber(form.threshold) }));
    if (ok) onClose();
  };
  const number = { type: 'number', min: '0', step: 'any', inputMode: 'decimal' };
  return (
    <Modal title={initial.id ? t('editProduct') : t('addProduct')} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label={t('name')}><input {...bind('name')} autoFocus maxLength={60} /></Field>
        <Field label={t('alias')}><input {...bind('alias')} maxLength={80} /></Field>
        <Field label={t('unit')}><input {...bind('unit')} maxLength={15} /></Field>
        <Field label={t('price')}><input {...number} {...bind('price')} /></Field>
        <Field label={t('stock')}><input {...number} {...bind('stock')} /></Field>
        <Field label={t('threshold')}><input {...number} {...bind('threshold')} /></Field>
        <FormActions onCancel={onClose} />
      </form>
    </Modal>
  );
}

function StockForm({ product, onClose }) {
  const { t, run } = useApp();
  const [qty, setQty] = useState('');
  const submit = (e) => { e.preventDefault(); if (run((d) => adjustStock(d, product.id, Number(qty)))) onClose(); };
  return (
    <Modal title={`${t('updateStock')}: ${product.name}`} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <p className="hint">{t('stock')}: <b>{product.stock} {product.unit}</b></p>
        <Field label={t('stockChange')}><input type="number" step="any" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus /></Field>
        <FormActions onCancel={onClose} />
      </form>
    </Modal>
  );
}

export default function Inventory() {
  const { t, data, run, ask } = useApp();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState(null);
  const [stocking, setStocking] = useState(null);
  const list = data.products.filter((p) => `${p.name} ${p.alias}`.toLowerCase().includes(query.trim().toLowerCase()));
  const value = data.products.reduce((s, p) => s + Math.round(p.price * p.stock), 0);
  const status = (p) => (p.stock === 0 ? ['out', 'danger'] : isLow(p) ? ['low', 'warn'] : ['ok', 'good']);
  return (
    <>
      <div className="toolbar">
        <input type="search" placeholder={t('searchProduct')} aria-label={t('searchProduct')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <button className="btn accent" onClick={() => setEditing({})}>+ {t('addProduct')}</button>
      </div>
      <p className="summary">{t('stockValue')}: <b>{rupees(value)}</b></p>
      {!list.length && <div className="card"><Empty /></div>}
      <div className="products">
        {list.map((p) => {
          const [label, tone] = status(p);
          return (
            <article className={`card product ${tone}`} key={p.id}>
              <header><h3>{p.name}</h3><span className={`pill ${tone}`}>{t(label)}</span></header>
              <p className="big-number">{p.stock} <small>{p.unit}</small></p>
              <p className="hint">{rupees(p.price)} / {p.unit} · {t('threshold')}: {p.threshold}</p>
              <footer>
                <button className="btn primary small" onClick={() => setStocking(p)}>{t('updateStock')}</button>
                <button className="link" onClick={() => setEditing(p)}>{t('edit')}</button>
                <button className="link danger" onClick={() => ask(t('confirmDelete'), () => run((d) => deleteProduct(d, p.id), 'removed'))}>{t('delete')}</button>
              </footer>
            </article>
          );
        })}
      </div>
      {editing && <ProductForm initial={editing} onClose={() => setEditing(null)} />}
      {stocking && <StockForm product={stocking} onClose={() => setStocking(null)} />}
    </>
  );
}
