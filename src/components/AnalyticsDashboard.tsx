'use client';

import { useEffect, useMemo, useState } from 'react';

import { bandLabel, fmtMoney, fmtMoneyFull } from '@/domain/pricing';
import type { Analytics } from '@/domain/types';
import TopBar from './TopBar';

/** Liquidation recovery assumptions — a lever, not a truth. */
const RATES = [30, 40, 50, 60] as const;

function Sparkline({ data }: { data: { units: number }[] }) {
  const { line, area } = useMemo(() => {
    const max = Math.max(1, ...data.map((d) => d.units));
    const n = data.length;

    const pts = data.map((d, i) => {
      const x = n <= 1 ? 0 : (i / (n - 1)) * 300;
      const y = 58 - (d.units / max) * 50;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });

    return {
      line: pts.join(' '),
      area: `M0,60 L${pts.join(' L')} L300,60 Z`,
    };
  }, [data]);

  return (
    <svg
      className="spark"
      viewBox="0 0 300 60"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="mcs-spark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c8102e" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#c8102e" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#mcs-spark)" />
      <polyline
        points={line}
        fill="none"
        stroke="#ea3b52"
        strokeWidth="1.6"
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState<Analytics | null>(null);
  const [rate, setRate] = useState<number>(40);
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<{
    mode: string;
    keepa: { configured: boolean; ok?: boolean; tokensLeft?: number | null };
  } | null>(null);

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => {});
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/analytics')
      .then((r) => r.json())
      .then((d: Analytics) => {
        if (alive) setData(d);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const totals = data?.totals;

  const maxBand = Math.max(1, ...(data?.byBand ?? []).map((b) => b.valueCents));
  const maxCat = Math.max(1, ...(data?.byCategory ?? []).map((c) => c.valueCents));

  const activeBands = (data?.byBand ?? []).filter(
    (b) => b.items > 0 && b.band !== 'unpriced',
  );
  const topCats = (data?.byCategory ?? []).slice(0, 6);

  const recovered = totals
    ? Math.round((totals.valueCents * rate) / 100)
    : 0;

  const last14Units = (data?.last14 ?? []).reduce((n, d) => n + d.units, 0);

  return (
    <>
      <TopBar
        subtitle="Analytics"
        right={
          <div className="counter">
            <b>{totals?.units ?? 0}</b> units
          </div>
        }
      />

      <div className="screen" style={{ paddingTop: 4 }}>
        {loading ? (
          <div className="empty">Reading the box…</div>
        ) : !totals || totals.items === 0 ? (
          <div className="empty">
            Nothing in stock yet.
            <br />
            Scan a unit and this fills in.
          </div>
        ) : (
          <div className="dash">
            {/* ── headline ─────────────────────────────────── */}
            <div className="hero">
              <div className="hk">Retail value in stock</div>
              <div className="hv">
                <span className="cur">$</span>
                {fmtMoneyFull(totals.valueCents)}
              </div>
              <div className="hsub">
                {totals.units} units · {totals.items} items · avg $
                {fmtMoney(totals.avgUnitValueCents)}/unit
              </div>

              <div className="hr" />

              <div className="rev">
                <div style={{ flex: 1 }}>
                  <div className="hk">Est. sellable at recovery rate</div>
                  <div className="rate">
                    {RATES.map((r) => (
                      <button
                        key={r}
                        className={rate === r ? 'on' : ''}
                        onClick={() => setRate(r)}
                      >
                        {r}%
                      </button>
                    ))}
                  </div>
                </div>
                <div className="rv">${fmtMoneyFull(recovered)}</div>
              </div>
            </div>

            {/* ── intake ───────────────────────────────────── */}
            <div className="stitle">
              Units added · last 14 days
              <span className="n">{last14Units} units</span>
            </div>
            <div className="sparkwrap">
              <Sparkline data={data.last14} />
              <div className="sparklabels">
                <span>{data.last14[0]?.date.slice(5)}</span>
                <span>{data.last14[13]?.date.slice(5)}</span>
              </div>
            </div>

            {/* ── value by band ────────────────────────────── */}
            <div className="stitle">
              Value by price band
              <span className="n">MSRP</span>
            </div>
            <div className="bars">
              {activeBands.map((b) => (
                <div className="bar-row" key={b.band}>
                  <div className="bl">{bandLabel(b.band)}</div>
                  <div className="bt">
                    <span
                      className="bf"
                      style={{ width: `${(b.valueCents / maxBand) * 100}%` }}
                    />
                  </div>
                  <div className="bv">${fmtMoneyFull(b.valueCents)}</div>
                </div>
              ))}
            </div>

            {/* ── value by category ────────────────────────── */}
            <div className="stitle">
              Value by category
              <span className="n">
                {totals.categories} categor{totals.categories === 1 ? 'y' : 'ies'}
              </span>
            </div>
            <div className="bars">
              {topCats.map((c) => (
                <div className="bar-row cat" key={c.category}>
                  <div className="bl">{c.category}</div>
                  <div className="bt">
                    <span
                      className="bf"
                      style={{ width: `${(c.valueCents / maxCat) * 100}%` }}
                    />
                  </div>
                  <div className="bv">${fmtMoneyFull(c.valueCents)}</div>
                </div>
              ))}
            </div>

            {/* ── ageing ───────────────────────────────────── */}
            <div className="stitle">
              Ageing
              <span className="n">oldest {totals.oldestDays}d</span>
            </div>
            <div className="aging">
              {data.aging.map((a) => (
                <div className="age" key={a.bucket}>
                  <div className="k">{a.bucket}</div>
                  <div className="v">{a.units}</div>
                  <div className="s">${fmtMoneyFull(a.valueCents)}</div>
                </div>
              ))}
            </div>

            {/* ── most valuable ────────────────────────────── */}
            <div className="stitle">Most valuable units</div>
            <div className="list">
              {data.topItems.map((t) => (
                <div className="titem" key={t.sku}>
                  <div className="thumb">{t.emoji}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="t">{t.title}</div>
                    <div className="s">
                      {t.sku} · ×{t.quantity}
                    </div>
                  </div>
                  <div className="v">
                    <b>${fmtMoneyFull(t.valueCents)}</b>
                  </div>
                </div>
              ))}
            </div>

            <div className="srcline">
              <span
                className="dot"
                style={{
                  background:
                    health?.mode === 'live' && health.keepa.ok
                      ? 'var(--red-bright)'
                      : 'var(--muted2)',
                  boxShadow: 'none',
                }}
              />
              {health == null
                ? 'Checking data source…'
                : health.mode === 'live'
                  ? health.keepa.ok
                    ? `Keepa connected · ${health.keepa.tokensLeft ?? '?'} tokens left`
                    : 'Keepa key configured but not answering — scans will fall back'
                  : 'Demo catalogue — add KEEPA_API_KEY for live Amazon data'}
            </div>
          </div>
        )}
      </div>
    </>
  );
}
