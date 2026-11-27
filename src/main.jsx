import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { parse } from "./parser.js";
import {
  load,
  save,
  seed,
  empty,
  apply,
  describe,
  answer,
  balance,
  outstanding,
  todaySales,
  salesOn,
  dayStart,
  lowStock,
} from "./store.js";
import { T } from "./i18n.js";
import "./styles.css";
const rs = (n) => "₹" + Math.round(n * 100) / 100,
  fmt = (t) =>
    new Date(t).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const ERR = {
  "not-allowed":
    "Microphone permission was denied. Allow it in the browser address bar, or type your command.",
  "service-not-allowed":
    "Microphone is blocked in this browser. Type your command instead.",
  "no-speech": "I did not hear anything. Tap the mic and try again.",
  "audio-capture": "No microphone found. Type your command instead.",
  network:
    "Speech recognition needs an online speech service, which this browser blocked (common in Brave). Use Chrome, or type your command.",
  aborted: "Listening stopped.",
};
function Assistant({ s, setS, t, lang }) {
  const [text, setText] = useState(""),
    [log, setLog] = useState([]),
    [pending, setPending] = useState(null),
    [sl, setSl] = useState("en-IN"),
    [say, setSay] = useState(false),
    [on, setOn] = useState(false),
    [err, setErr] = useState(""),
    last = useRef("");
  const reply = (m, k = "bot") => {
    setLog((l) => [...l.slice(-6), { k, m }]);
    if (say && k === "bot" && window.speechSynthesis) {
      try {
        const u = new SpeechSynthesisUtterance(m);
        u.lang = sl;
        speechSynthesis.speak(u);
      } catch {}
    }
  };
  const run = (raw) => {
    setErr("");
    setPending(null);
    const a = parse(raw, s);
    setLog((l) => [...l.slice(-6), { k: "me", m: raw }]);
    last.current = raw;
    if (a.intent === "empty") return;
    if (a.intent === "query") return reply(answer(s, a));
    if (a.intent === "error") return reply(a.msg);
    if (a.intent === "unknown")
      return reply(
        'I did not understand. Try: "Aaj 500 ki sale hui", "Ramesh ko 200 udhaar likho", "Ramesh ne 100 diye", "Maggi ke 10 packet aaye".',
      );
    if (a.intent === "ambiguous") {
      setPending({ a });
      return reply("Which customer do you mean?");
    }
    setPending({ a });
    reply(t.check + " " + describe(s, a));
  };
  const pick = (o) => {
    const raw =
      pending.a.text.replace(new RegExp(o.name.split(" ")[0], "i"), "") + " " + o.name;
    run(raw.includes(o.name) ? pending.a.text.replace(/\S+/, o.name) : raw);
  };
  const confirm = () => {
    const r = apply(s, pending.a);
    if (r.error) {
      reply(r.error);
    } else {
      setS(r.state);
      reply("Saved.");
    }
    setPending(null);
  };
  const mic = () => {
    if (!SR)
      return setErr(
        "This browser does not support voice recognition. Type your command below.",
      );
    try {
      const r = new SR();
      r.lang = sl;
      r.interimResults = false;
      r.onresult = (e) => {
        const x = e.results[0][0].transcript;
        setText(x);
        run(x);
      };
      r.onerror = (e) =>
        setErr(
          ERR[e.error] || "Voice error: " + e.error + ". Type your command instead.",
        );
      r.onend = () => setOn(false);
      setOn(true);
      r.start();
    } catch (e) {
      setOn(false);
      setErr("Could not start the microphone. Type your command instead.");
    }
  };
  return (
    <aside className="assist">
      <h3>{t.ask}</h3>
      <div className="log">
        {log.length === 0 && (
          <p className="muted">
            Try: "Aaj 500 ki sale hui" · "Ramesh ko 200 udhaar likho" · "Ramesh ka kitna
            udhaar hai?"
          </p>
        )}
        {log.map((l, i) => (
          <p key={i} className={l.k}>
            {l.m}
          </p>
        ))}
      </div>
      {pending && pending.a.intent === "ambiguous" && (
        <div className="row">
          {pending.a.options.map((o) => (
            <button key={o.id} onClick={() => pick(o)}>
              {o.name}
            </button>
          ))}
        </div>
      )}
      {pending && pending.a.intent !== "ambiguous" && (
        <div className="row">
          <button className="pri" onClick={confirm}>
            {t.confirm}
          </button>
          <button onClick={() => setPending(null)}>{t.cancel}</button>
        </div>
      )}
      {err && (
        <div className="err">
          {err} {last.current && <button onClick={() => run(last.current)}>Retry</button>}
        </div>
      )}
      <div className="row">
        <select value={sl} onChange={(e) => setSl(e.target.value)}>
          <option value="en-IN">English (India)</option>
          <option value="hi-IN">हिन्दी / Hinglish</option>
        </select>
        <label>
          <input
            type="checkbox"
            checked={say}
            onChange={(e) => setSay(e.target.checked)}
          />{" "}
          {t.read}
        </label>
      </div>
      <div className="row">
        <button
          className={"mic" + (on ? " on" : "")}
          onClick={mic}
          aria-label="microphone"
        >
          {on ? "● …" : "🎤 " + t.mic}
        </button>
        <input
          value={text}
          placeholder="Type a command"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && text.trim()) {
              run(text);
              setText("");
            }
          }}
        />
        <button
          className="pri"
          onClick={() => {
            if (text.trim()) {
              run(text);
              setText("");
            }
          }}
        >
          {t.send}
        </button>
      </div>
    </aside>
  );
}
const Card = ({ l, v, c }) => (
  <div className={"card stat " + (c || "")}>
    <span>{l}</span>
    <b>{v}</b>
  </div>
);
function Dash({ s, t }) {
  const days = [...Array(7)].map((_, i) => {
      const d = dayStart() - (6 - i) * 864e5;
      return {
        d: new Date(d).toLocaleDateString("en-IN", { weekday: "short" }),
        v: salesOn(s, d),
      };
    }),
    mx = Math.max(1, ...days.map((x) => x.v));
  const dues = s.customers
      .map((c) => ({ ...c, b: balance(s, c.id) }))
      .filter((c) => c.b > 0)
      .sort((a, b) => b.b - a.b)
      .slice(0, 5),
    nameOf = (x) =>
      s.customers.find((c) => c.id === x.customerId)?.name ||
      s.products.find((p) => p.id === x.productId)?.name ||
      "";
  return (
    <>
      <div className="grid4">
        <Card l={t.today} v={rs(todaySales(s))} />
        <Card l={t.out} v={rs(outstanding(s))} c="warn" />
        <Card l={t.cust} v={s.customers.length} />
        <Card l={t.low} v={lowStock(s).length} c="warn" />
      </div>
      <div className="grid2">
        <div className="card">
          <h4>{t.week}</h4>
          <div className="bars">
            {days.map((x) => (
              <div key={x.d}>
                <i style={{ height: (x.v / mx) * 100 + "%" }} title={rs(x.v)} />
                <small>{x.d}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="card">
          <h4>{t.low}</h4>
          {lowStock(s).length ? (
            lowStock(s).map((p) => (
              <p key={p.id}>
                {p.name}: <b>{p.qty}</b> {p.unit}
              </p>
            ))
          ) : (
            <p className="muted">{t.none}</p>
          )}
          <h4>{t.dues}</h4>
          {dues.length ? (
            dues.map((c) => (
              <p key={c.id}>
                {c.name}: <b>{rs(c.b)}</b>
              </p>
            ))
          ) : (
            <p className="muted">{t.none}</p>
          )}
        </div>
      </div>
      <div className="card">
        <h4>{t.recent}</h4>
        <Tx s={s} t={t} n={6} />
      </div>
    </>
  );
}
function Tx({ s, t, n, q = "" }) {
  const nameOf = (x) =>
    s.customers.find((c) => c.id === x.customerId)?.name ||
    s.products.find((p) => p.id === x.productId)?.name ||
    "";
  const rows = [...s.tx]
    .reverse()
    .filter((x) => (t[x.type] + " " + nameOf(x)).toLowerCase().includes(q.toLowerCase()))
    .slice(0, n || 999);
  return rows.length ? (
    <div className="tbl">
      {rows.map((x) => (
        <div key={x.id} className="tr">
          <span>{fmt(x.ts)}</span>
          <span className={"tag " + x.type}>{t[x.type]}</span>
          <span>
            {nameOf(x)}
            {x.qty && x.type !== "cash_sale" ? ` ×${x.qty}` : ""}
          </span>
          <b>{x.amount ? rs(x.amount) : x.qty ? x.qty : ""}</b>
        </div>
      ))}
    </div>
  ) : (
    <p className="muted">{t.none}</p>
  );
}
const sale = "cash_sale";
function Khata({ s, setS, t }) {
  const [q, setQ] = useState(""),
    [n, setN] = useState(""),
    [msg, setMsg] = useState("");
  const add = () => {
    const nm = n.trim();
    if (!nm) return;
    if (s.customers.some((c) => c.name.toLowerCase() === nm.toLowerCase()))
      return setMsg("Customer already exists.");
    setS({
      ...s,
      customers: [
        ...s.customers,
        { id: Math.random().toString(36).slice(2, 9), name: nm },
      ],
    });
    setN("");
    setMsg("");
  };
  const del = (c) => {
    if (balance(s, c.id) > 0)
      return setMsg(
        `${c.name} still owes ${rs(balance(s, c.id))}. Clear the balance before deleting.`,
      );
    if (confirm("Delete " + c.name + "?"))
      setS({
        ...s,
        customers: s.customers.filter((x) => x.id !== c.id),
        tx: s.tx.filter((x) => x.customerId !== c.id),
      });
  };
  const ed = (c) => {
    const nm = prompt("Name", c.name);
    if (nm && nm.trim())
      setS({
        ...s,
        customers: s.customers.map((x) =>
          x.id === c.id ? { ...x, name: nm.trim() } : x,
        ),
      });
  };
  return (
    <div className="card">
      <div className="row">
        <input placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
        <input placeholder={t.name} value={n} onChange={(e) => setN(e.target.value)} />
        <button className="pri" onClick={add}>
          {t.addC}
        </button>
      </div>
      {msg && <p className="err">{msg}</p>}
      <p>
        {t.out}: <b>{rs(outstanding(s))}</b>
      </p>
      {s.customers
        .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))
        .map((c) => (
          <details key={c.id} className="cust">
            <summary>
              <span>{c.name}</span>
              <b className={balance(s, c.id) > 0 ? "due" : ""}>{rs(balance(s, c.id))}</b>
            </summary>
            <div className="row">
              <button onClick={() => ed(c)}>Edit</button>
              <button onClick={() => del(c)}>Delete</button>
            </div>
            <Tx s={{ ...s, tx: s.tx.filter((x) => x.customerId === c.id) }} t={t} />
          </details>
        ))}
      {!s.customers.length && <p className="muted">{t.none}</p>}
    </div>
  );
}
function Inv({ s, setS, t }) {
  const [q, setQ] = useState(""),
    [f, setF] = useState({ name: "", price: "", qty: "", unit: "packet", low: 5 }),
    [msg, setMsg] = useState("");
  const add = () => {
    const price = +f.price,
      qty = +f.qty;
    if (!f.name.trim() || !(price > 0) || !(qty >= 0) || f.qty === "")
      return setMsg("Enter a name, a price above 0 and a quantity.");
    if (s.products.some((p) => p.name.toLowerCase() === f.name.trim().toLowerCase()))
      return setMsg("Product already exists.");
    setMsg("");
    setS({
      ...s,
      products: [
        ...s.products,
        {
          id: Math.random().toString(36).slice(2, 9),
          name: f.name.trim(),
          category: "General",
          price,
          qty,
          unit: f.unit,
          low: +f.low,
        },
      ],
    });
    setF({ ...f, name: "", price: "", qty: "" });
  };
  const adj = (p, d) => {
    const r = apply(s, {
      intent: d > 0 ? "stockIn" : "stockOut",
      productId: p.id,
      qty: Math.abs(d),
    });
    r.error ? setMsg(r.error) : setS(r.state);
  };
  const sell = (p) => {
    const r = apply(s, { intent: "productSale", productId: p.id, qty: 1 });
    r.error ? setMsg(r.error) : setS(r.state);
  };
  const del = (p) => {
    if (confirm("Delete " + p.name + "?"))
      setS({ ...s, products: s.products.filter((x) => x.id !== p.id) });
  };
  return (
    <div className="card">
      <div className="row">
        <input placeholder={t.search} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="row wrap">
        <input
          placeholder={t.name}
          value={f.name}
          onChange={(e) => setF({ ...f, name: e.target.value })}
        />
        <input
          type="number"
          placeholder={t.price}
          value={f.price}
          onChange={(e) => setF({ ...f, price: e.target.value })}
        />
        <input
          type="number"
          placeholder={t.qty}
          value={f.qty}
          onChange={(e) => setF({ ...f, qty: e.target.value })}
        />
        <input
          placeholder={t.unit}
          value={f.unit}
          onChange={(e) => setF({ ...f, unit: e.target.value })}
        />
        <button className="pri" onClick={add}>
          {t.addP}
        </button>
      </div>
      {msg && <p className="err">{msg}</p>}
      <div className="tbl">
        {s.products
          .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
          .map((p) => (
            <div key={p.id} className="tr">
              <b>{p.name}</b>
              <span className={p.qty <= p.low ? "due" : ""}>
                {p.qty} {p.unit}
                {p.qty <= p.low ? " ⚠ low" : ""}
              </span>
              <span>{rs(p.price)}</span>
              <span className="row">
                <button onClick={() => adj(p, 1)}>+1</button>
                <button onClick={() => adj(p, -1)}>−1</button>
                <button onClick={() => sell(p)}>Sell 1</button>
                <button onClick={() => del(p)}>✕</button>
              </span>
            </div>
          ))}
      </div>
      {!s.products.length && <p className="muted">{t.none}</p>}
    </div>
  );
}
function App() {
  const [s, setS0] = useState(load),
    [tab, setTab] = useState("dash"),
    [lang, setLang] = useState("en"),
    [q, setQ] = useState(""),
    t = T[lang];
  const setS = (x) => {
    setS0(x);
    save(x);
  };
  const back = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(s)], { type: "application/json" }),
    );
    a.download = "dukaan-dost-backup.json";
    a.click();
  };
  const rest = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    f.text().then((x) => {
      try {
        const d = JSON.parse(x);
        if (
          !Array.isArray(d.customers) ||
          !Array.isArray(d.products) ||
          !Array.isArray(d.tx)
        )
          throw 0;
        setS({ sample: false, ...d });
      } catch {
        alert("Invalid backup file.");
      }
    });
    e.target.value = "";
  };
  const tabs = [
    ["dash", t.dash],
    ["khata", t.khata],
    ["inv", t.inv],
    ["hist", t.hist],
  ];
  return (
    <div className="app">
      <nav>
        <div className="brand">
          <b>Dukaan Dost</b>
          <small>{t.tagline}</small>
        </div>
        {tabs.map(([k, l]) => (
          <button key={k} className={tab === k ? "act" : ""} onClick={() => setTab(k)}>
            {l}
          </button>
        ))}
        <div className="sp" />
        <div className="row">
          <button className={lang === "en" ? "act" : ""} onClick={() => setLang("en")}>
            English
          </button>
          <button className={lang === "hi" ? "act" : ""} onClick={() => setLang("hi")}>
            हिन्दी
          </button>
        </div>
        <button
          onClick={() => {
            if (confirm("Clear everything and start an empty shop?")) setS(empty());
          }}
        >
          {t.own}
        </button>
        <button onClick={() => setS(seed())}>{t.load}</button>
        <button onClick={back}>{t.backup}</button>
        <label className="btn">
          {t.restore}
          <input type="file" accept="application/json" hidden onChange={rest} />
        </label>
      </nav>
      <main>
        {s.sample && <div className="badge">{t.sample}</div>}
        {tab === "dash" && <Dash s={s} t={t} />}
        {tab === "khata" && <Khata s={s} setS={setS} t={t} />}
        {tab === "inv" && <Inv s={s} setS={setS} t={t} />}
        {tab === "hist" && (
          <div className="card">
            <input
              placeholder={t.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <Tx s={s} t={t} q={q} />
          </div>
        )}
      </main>
      <Assistant s={s} setS={setS} t={t} lang={lang} />
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
