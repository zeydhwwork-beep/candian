'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  BANDS,
  bandById,
  bandColor,
  bandLabel,
  fmtMoney,
} from '@/domain/pricing';
import type { BandId, ItemView, Stats } from '@/domain/types';
import TopBar from './TopBar';

type BandFilter = BandId | 'all';

export default function InventoryBrowser() {
  const [items, setItems] = useState<ItemView[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [query, setQuery] = useState('');
  const [band, setBand] = useState<BandFilter>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetch('/api/items')
      .then((r) => r.json())
      .then((d: { items: ItemView[]; stats: Stats }) => {
        if (!alive) return;
        setItems(d.items);
        setStats(d.stats);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return items.filter(({ item, product }) => {
      if (band !== 'all' && item.band !== band) return false;
      if (!needle) return true;

      return [
        product.title,
        product.brand,
        product.asin ?? '',
        item.sku,
        item.category,
      ].some((s) => s.toLowerCase().includes(needle));
    });
  }, [items, query, band]);

  return (
    <>
      <TopBar
        subtitle="Inventory"
        right={
          <div className="counter">
            <b>{stats?.totalItems ?? 0}</b> items
          </div>
        }
      />

      <div className="screen" style={{ paddingTop: 4 }}>
        <div className="statbar">
          <div className="stat">
            <div className="k">Items</div>
            <div className="v">{stats?.totalItems ?? 0}</div>
          </div>
          <div className="stat">
            <div className="k">Units</div>
            <div className="v">{stats?.totalUnits ?? 0}</div>
          </div>
          <div className="stat">
            <div className="k">MSRP value</div>
            <div className="v">
              ${fmtMoney(stats?.totalValueCents ?? 0)}
            </div>
          </div>
        </div>

        <div className="searchwrap">
          <svg
            width="17"
            height="17"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            className="search"
            placeholder="Search title, ASIN or SKU"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="filters">
          <button
            className={band === 'all' ? 'fchip on' : 'fchip'}
            onClick={() => setBand('all')}
          >
            All
          </button>
          {BANDS.map((b) => (
            <button
              key={b.id}
              className={band === b.id ? 'fchip on' : 'fchip'}
              onClick={() => setBand(b.id)}
            >
              {b.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="empty">Loading inventory…</div>
        ) : filtered.length === 0 ? (
          <div className="empty">
            Nothing here yet.
            <br />
            Scan a unit to start filling this box.
          </div>
        ) : (
          <div className="list">
            {filtered.map(({ item, product }) => (
              <div key={item.id} className="item">
                <div className="thumb">
                  {product.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={product.imageUrl} alt="" />
                  ) : (
                    product.emoji
                  )}
                </div>
                <div className="mid">
                  <div className="t">{product.title}</div>
                  <div className="s">
                    <span
                      className="miniband"
                      style={{ background: bandColor(item.band) }}
                    />
                    {bandLabel(item.band)} · {item.sku}
                  </div>
                </div>
                <div className="right">
                  <div className="p">${fmtMoney(item.msrpCents)}</div>
                  <div className="q">×{item.quantity}</div>
                </div>
              </div>
            ))}
          </div>
        )}

        {band !== 'all' && bandById(band) ? (
          <div style={{ fontSize: 11.5, color: 'var(--muted2)' }}>
            {filtered.length} item{filtered.length === 1 ? '' : 's'} in{' '}
            {bandLabel(band)}
          </div>
        ) : null}
      </div>
    </>
  );
}
