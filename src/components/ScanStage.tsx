'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';

import { CODE_LABELS } from '@/domain/identifiers';
import { bandColor, bandFor, bandLabel, fmtMoney } from '@/domain/pricing';
import type { Condition, Product, ScanResult, TraceStep } from '@/domain/types';
import TopBar from './TopBar';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Codes the "Try" row offers — one per identifier type. */
const TRY_CODES = [
  { label: 'UPC', code: '012345678905' },
  { label: 'FNSKU', code: 'X00DEMO123' },
  { label: 'ASIN', code: 'B0DEMO0042' },
  { label: 'LPN', code: 'LPNRR8821337' },
];

const CONDITIONS: { id: Condition; label: string }[] = [
  { id: 'new', label: 'New' },
  { id: 'open_box', label: 'Open box' },
  { id: 'used', label: 'Used' },
];

export default function ScanStage() {
  const [busy, setBusy] = useState(false);
  const [pendingCode, setPendingCode] = useState('');
  const [trace, setTrace] = useState<TraceStep[] | null>(null);
  const [scan, setScan] = useState<ScanResult | null>(null);
  const [open, setOpen] = useState(false);
  const [demo, setDemo] = useState(false);
  const [count, setCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [msrpDraft, setMsrpDraft] = useState('');
  const [category, setCategory] = useState('');
  const [condition, setCondition] = useState<Condition>('new');
  const [qty, setQty] = useState(1);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const busyRef = useRef(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const msrpCents = useMemo(() => {
    const n = Number.parseFloat(msrpDraft);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
  }, [msrpDraft]);

  const band = bandFor(msrpCents);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2100);
  }, []);

  const closeSheet = useCallback(() => {
    setOpen(false);
    document.body.classList.remove('sheet-open');
  }, []);

  const hydrateCard = useCallback((p: Product) => {
    setMsrpDraft(p.msrpCents == null ? '' : (p.msrpCents / 100).toFixed(2));
    setCategory(p.category);
    setCondition('new');
    setQty(1);
  }, []);

  const runScan = useCallback(
    async (code?: string) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusy(true);
      setScan(null);
      setTrace(null);
      setPendingCode(code ?? '');
      closeSheet();

      const t0 = performance.now();

      try {
        const res = await fetch('/api/scans', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ code: code ?? '' }),
        });
        if (!res.ok) throw new Error('resolve failed');

        const data = (await res.json()) as ScanResult;

        // A 120 ms flash reads as a glitch. Hold the cascade long enough
        // for the operator to see which tier answered.
        const elapsed = performance.now() - t0;
        await wait(Math.max(0, 620 - elapsed));

        setPendingCode(data.code);
        setTrace(data.trace);
        setDemo(data.demo);

        await wait(460);

        setTrace(null);
        setScan(data);
        setOpen(true);
        document.body.classList.add('sheet-open');
        if (data.product) hydrateCard(data.product);
      } catch {
        setTrace(null);
        showToast('Scan failed — try again');
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [closeSheet, hydrateCard, showToast],
  );

  const save = useCallback(async () => {
    const product = scan?.product;
    if (!product || saving) return;

    setSaving(true);
    try {
      const res = await fetch('/api/items', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          msrpCents,
          category,
          condition,
          quantity: qty,
        }),
      });
      if (!res.ok) throw new Error('save failed');

      const data = (await res.json()) as { item: { sku: string } };
      closeSheet();
      setCount((c) => c + 1);
      showToast(data.item.sku);
    } catch {
      showToast('Could not save');
    } finally {
      setSaving(false);
    }
  }, [scan, saving, msrpCents, category, condition, qty, closeSheet, showToast]);

  const applyCandidate = useCallback(
    (p: Product) => {
      setScan((s) =>
        s ? { ...s, product: p, notFound: false, confidence: 0.6 } : s,
      );
      hydrateCard(p);
    },
    [hydrateCard],
  );

  // Initial count + one resolved scan so the screen is never empty.
  useEffect(() => {
    let alive = true;

    fetch('/api/items')
      .then((r) => r.json())
      .then((d: { stats?: { totalItems?: number } }) => {
        if (alive && typeof d.stats?.totalItems === 'number') {
          setCount(d.stats.totalItems);
        }
      })
      .catch(() => {});

    const t = setTimeout(() => {
      if (alive) void runScan();
    }, 420);

    return () => {
      alive = false;
      clearTimeout(t);
      // Leaving the page must not leave the tab bar hidden.
      document.body.classList.remove('sheet-open');
    };
  }, [runScan]);

  // Space = scan, Enter = save. Keeps both hands free.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        void runScan();
      } else if (e.key === 'Enter' && open) {
        e.preventDefault();
        void save();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [runScan, save, open]);

  const product = scan?.product ?? null;
  const chipType = scan ? CODE_LABELS[scan.codeType] : 'SCAN';

  return (
    <>
      <TopBar
        subtitle="Shipment 2026-W49 · Box 14"
        demo={demo}
        right={
          <div className="counter">
            <span className="dot" />
            <b>{count}</b> scanned
          </div>
        }
      />

      <div className="screen">
        <div className="stage">
          <section className="scanpane">
            <div className={trace ? 'viewport locked' : 'viewport'}>
              <span className="bracket tl" />
              <span className="bracket tr" />
              <span className="bracket bl" />
              <span className="bracket br" />
              <div className="scanline" />

              <div className="target">
                <div className="ghost">
                  <div className="barcode-ghost" />
                </div>
              </div>

              <div className="hint" style={{ opacity: trace || busy ? 0 : 1 }}>
                Point at a barcode or <b>FNSKU</b>
              </div>

              {pendingCode ? (
                <div className="codechip show">
                  <span className="type">{chipType}</span>
                  <span>{pendingCode}</span>
                </div>
              ) : null}
            </div>

            <div className="controls">
              <button
                className="shutter"
                onClick={() => void runScan()}
                disabled={busy}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                >
                  <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
                  <path d="M3 12h18" />
                </svg>
                {busy ? 'Resolving…' : 'Scan unit'}
              </button>

              <button
                className="iconbtn"
                title="Enter a code"
                onClick={() => setManualOpen((v) => !v)}
              >
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                >
                  <rect x="2" y="6" width="20" height="12" rx="2.5" />
                  <path
                    d="M6 10h1M9 10h1M12 10h1M15 10h1M18 10h1M6 14h1M9 14h1M12 14h1M15 14h1M18 14h1"
                    opacity=".55"
                  />
                </svg>
              </button>
            </div>

            {manualOpen ? (
              <div className="searchwrap">
                <input
                  className="search"
                  style={{ paddingLeft: 14 }}
                  autoFocus
                  value={manualCode}
                  placeholder="Paste a UPC, ASIN, FNSKU or LPN"
                  onChange={(e) => setManualCode(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && manualCode.trim()) {
                      void runScan(manualCode.trim());
                      setManualCode('');
                      setManualOpen(false);
                    }
                    if (e.key === 'Escape') setManualOpen(false);
                  }}
                />
              </div>
            ) : null}

            <div className="tries">
              <span className="chip" style={{ opacity: 0.6, cursor: 'default' }}>
                Try
              </span>
              {TRY_CODES.map((t) => (
                <button
                  key={t.code}
                  className="chip"
                  onClick={() => void runScan(t.code)}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {busy || trace ? (
              <div className="trace show">
                {trace ? (
                  trace.map((s) => (
                    <div key={s.id} className={`trow ${s.state}`}>
                      <span className="ic">
                        {s.state === 'done' ? '✓' : s.state === 'skip' ? '–' : '!'}
                      </span>
                      <span className="name">{s.name}</span>
                      {s.note ? <span className="note">{s.note}</span> : null}
                      <span className="ms">
                        {s.state === 'skip' ? 'skipped' : `${s.ms} ms`}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="trow run">
                    <span className="ic" />
                    <span className="name">
                      Resolving {pendingCode || 'unit'}…
                    </span>
                  </div>
                )}
              </div>
            ) : null}
          </section>

          <div className={open ? 'sheet open' : 'sheet'} aria-hidden={!open}>
            <div className="card">
              <div className="grab" />

              {product ? (
                <>
                  <div className="phead">
                    <div className="thumb">
                      {product.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={product.imageUrl} alt="" />
                      ) : (
                        product.emoji
                      )}
                    </div>
                    <div className="pmeta">
                      <div className="ptitle">{product.title}</div>
                      <div className="psub">
                        <span>{product.brand}</span>
                        <span className="sep" />
                        <span>{product.asin}</span>
                        <span className="sep" />
                        <span
                          className={
                            (scan?.confidence ?? 0) >= 0.9 ? 'conf' : 'conf med'
                          }
                        >
                          {Math.round((scan?.confidence ?? 0) * 100)}% match
                        </span>
                        {product.source === 'demo' ? (
                          <span className="conf med" title="From the built-in sample catalogue, not Amazon">
                            sample
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="priceblock">
                    <div>
                      <div className="plabel">MSRP</div>
                      <div className="pval">
                        <span className="cur">CA$</span>
                        <input
                          value={msrpDraft}
                          inputMode="decimal"
                          aria-label="MSRP"
                          onChange={(e) => {
                            const v = e.target.value;
                            if (/^\d*\.?\d{0,2}$/.test(v)) setMsrpDraft(v);
                          }}
                        />
                      </div>
                    </div>
                    <div className="mkt">
                      <div className="k">Market</div>
                      <div className="v">
                        CA${fmtMoney(product.marketCents)}
                      </div>
                    </div>
                  </div>

                  <div className="row">
                    <span
                      className="band auto"
                      style={{ '--bc': bandColor(band) } as CSSProperties}
                    >
                      <span className="d" />
                      {bandLabel(band)}
                    </span>

                    <select
                      className="cat"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      aria-label="Category"
                    >
                      {[
                        product.category,
                        'Electronics',
                        'Appliances',
                        'Home & Kitchen',
                        'Toys & Games',
                        'Beauty',
                        'Computers',
                        'Clothing',
                        'Outdoor',
                        'Household',
                        'Uncategorized',
                      ]
                        .filter((c, i, a) => a.indexOf(c) === i)
                        .map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="fieldrow">
                    <div className="field">
                      <div className="flabel">Condition</div>
                      <div className="seg">
                        {CONDITIONS.map((c) => (
                          <button
                            key={c.id}
                            className={condition === c.id ? 'on' : ''}
                            onClick={() => setCondition(c.id)}
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="field" style={{ flex: '0 0 104px' }}>
                      <div className="flabel">Quantity</div>
                      <div className="stepper">
                        <button
                          onClick={() => setQty((q) => Math.max(1, q - 1))}
                          aria-label="Decrease quantity"
                        >
                          −
                        </button>
                        <span className="q">{qty}</span>
                        <button
                          onClick={() => setQty((q) => Math.min(999, q + 1))}
                          aria-label="Increase quantity"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="actions">
                    <button
                      className="save"
                      onClick={() => void save()}
                      disabled={saving}
                    >
                      {saving ? 'Saving…' : 'Add to inventory'}
                    </button>
                    <button
                      className="reject"
                      title="Not this product"
                      onClick={() => {
                        closeSheet();
                        setScan(null);
                      }}
                    >
                      <svg
                        width="19"
                        height="19"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                      >
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    </button>
                  </div>
                </>
              ) : scan?.notFound ? (
                <>
                  <div className="notice">
                    <div className="txt">
                      {scan.vendorError ? (
                        <>
                          <b>Lookup failed — {scan.vendorError}</b>
                          The barcode itself may be fine. Check the Keepa key
                          and token balance, then scan again.
                        </>
                      ) : (
                        <>
                          <b>No match for {scan.code}</b>
                          Nothing in the catalogue or Keepa. Pick the product
                          manually, or scan another barcode printed on the
                          carton.
                        </>
                      )}
                    </div>
                  </div>

                  <div className="picker">
                    {scan.candidates.map((p) => (
                      <button
                        key={p.id}
                        className="picker-row"
                        onClick={() => applyCandidate(p)}
                      >
                        <div className="thumb">{p.emoji}</div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div className="t">{p.title}</div>
                          <div className="s">
                            {p.brand} · {p.asin}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>

                  <div className="actions">
                    <button className="save" onClick={closeSheet}>
                      Close
                    </button>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      <div className={toast ? 'toast show' : 'toast'}>
        <span>Added</span>
        <span className="k">{toast}</span>
        <span>to inventory</span>
      </div>
    </>
  );
}
