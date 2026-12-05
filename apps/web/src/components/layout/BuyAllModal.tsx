// RIGVERSE — Buy All Modal
// Shows a per-retailer breakdown before opening cart tabs.
// The user confirms here, then we open one tab per retailer (or batch).

'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useBuildStore, usePricingStore } from '@/hooks/stores';
import { buildDispatchPlan, openRetailerTabs } from '@/lib/retailer/dispatch';
import { RETAILERS } from '@/lib/retailer/index';
import { formatINR } from '@/lib/totals';
import { getProduct } from '@/lib/catalog';

interface BuyAllModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BuyAllModal({ isOpen, onClose }: BuyAllModalProps) {
  const components = useBuildStore((s) => s.components);
  const snapshots = usePricingStore((s) => s.snapshots);
  const [productNames, setProductNames] = useState<Record<string, string>>({});
  const [launched, setLaunched] = useState(false);

  const plan = buildDispatchPlan(components, snapshots);

  // Resolve product names from catalog
  useEffect(() => {
    if (!isOpen) return;
    const ids = Object.values(components)
      .filter((c): c is NonNullable<typeof c> => c !== null && !c.hidden)
      .map((c) => c.productId);

    Promise.all(
      ids.map(async (id) => {
        const p = await getProduct(id).catch(() => null);
        return [id, p?.name ?? id] as [string, string];
      }),
    ).then((pairs) => {
      setProductNames(Object.fromEntries(pairs));
    });

    setLaunched(false);
  }, [isOpen, components]);

  function handleBuyAll() {
    openRetailerTabs(plan);
    setLaunched(true);
  }

  const hasItems = plan.totalItems > 0;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            key="buy-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm"
            onClick={onClose}
          />

          {/* Panel */}
          <motion.div
            key="buy-panel"
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed inset-x-4 top-1/2 -translate-y-1/2 z-50 mx-auto max-w-lg"
            role="dialog"
            aria-modal="true"
            aria-label="Buy All — Order Summary"
          >
            <div className="rounded-2xl border border-rigverse-border bg-rigverse-panel/95 backdrop-blur shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-rigverse-border">
                <div>
                  <h2 className="font-heading text-lg font-bold tracking-tight text-white">
                    Buy All Components
                  </h2>
                  <p className="text-xs text-rigverse-muted mt-0.5">
                    Opens {plan.groups.length} store{plan.groups.length !== 1 ? 's' : ''} in separate tabs · you pay on each site
                  </p>
                </div>
                <button
                  onClick={onClose}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-rigverse-muted hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Close"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="px-6 py-4 space-y-3 max-h-[55vh] overflow-y-auto">
                {!hasItems ? (
                  <p className="text-sm text-rigverse-muted text-center py-6">
                    No components selected yet. Add components in Forge first.
                  </p>
                ) : (
                  <>
                    {plan.groups.map((group) => {
                      const config = RETAILERS[group.retailerId];
                      return (
                        <div
                          key={group.retailerId}
                          className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4"
                        >
                          {/* Retailer header */}
                          <div className="flex items-center gap-3 mb-3">
                            <div
                              className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-bold text-black"
                              style={{ backgroundColor: config.color }}
                            >
                              {config.logoInitials}
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-white">{config.name}</p>
                              <p className="text-[10px] text-rigverse-muted">{config.domain}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-sm font-bold text-rigverse-neon-cyan font-mono">
                                {formatINR(group.subtotal)}
                              </p>
                              <p className="text-[10px] text-rigverse-muted">
                                {group.itemCount} item{group.itemCount !== 1 ? 's' : ''}
                              </p>
                            </div>
                          </div>

                          {/* Items list */}
                          <div className="space-y-1.5 pl-11">
                            {group.items.map((item) => (
                              <div key={item.productId} className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="text-[9px] text-rigverse-muted uppercase tracking-wider shrink-0">
                                    {item.category}
                                  </span>
                                  <span className="text-[11px] text-white truncate">
                                    {productNames[item.productId] ?? item.productId}
                                  </span>
                                </div>
                                <span className="text-[11px] font-mono text-white shrink-0">
                                  {item.price > 0 ? formatINR(item.price) : '—'}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Tab count hint */}
                          <p className="mt-3 text-[9px] text-rigverse-muted pl-11">
                            {config.supportsMultiCart
                              ? `Opens ${Math.ceil(group.itemCount / 3)} tab${Math.ceil(group.itemCount / 3) > 1 ? 's' : ''} (up to 3 items per Amazon cart)`
                              : `Opens ${group.itemCount} tab${group.itemCount > 1 ? 's' : ''}`}
                          </p>
                        </div>
                      );
                    })}

                    {plan.unroutableItems.length > 0 && (
                      <div className="rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-3">
                        <p className="text-xs text-yellow-400 font-semibold mb-1">
                          {plan.unroutableItems.length} item{plan.unroutableItems.length > 1 ? 's' : ''} need manual search
                        </p>
                        {plan.unroutableItems.map((it) => (
                          <p key={it.productId} className="text-[10px] text-rigverse-muted">
                            {it.category}: {productNames[it.productId] ?? it.productId}
                          </p>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              {hasItems && (
                <div className="px-6 py-4 border-t border-rigverse-border">
                  {/* Total row */}
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <p className="text-xs text-rigverse-muted">Combined Total</p>
                      <p className="text-2xl font-bold text-rigverse-neon-cyan font-mono font-heading">
                        {formatINR(plan.totalPrice)}
                      </p>
                    </div>
                    <div className="text-right text-[10px] text-rigverse-muted space-y-0.5">
                      <p>{plan.totalItems} components</p>
                      <p>{plan.groups.length} retailer{plan.groups.length !== 1 ? 's' : ''}</p>
                    </div>
                  </div>

                  {launched ? (
                    <div className="rounded-xl bg-rigverse-neon-cyan/10 border border-rigverse-neon-cyan/30 p-3 text-center">
                      <p className="text-xs font-semibold text-rigverse-neon-cyan">
                        ✓ Tabs opened — complete your order on each retailer's site
                      </p>
                      <p className="text-[10px] text-rigverse-muted mt-1">
                        Check your browser's tab bar if any were blocked by a popup blocker.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <motion.button
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={handleBuyAll}
                        className="w-full py-3 rounded-xl bg-rigverse-neon-cyan text-black font-bold text-sm tracking-wide shadow-[0_0_30px_rgba(165,255,0,0.4)] hover:shadow-[0_0_50px_rgba(165,255,0,0.6)] transition-all"
                      >
                        Open All Carts →
                      </motion.button>
                      <p className="text-[9px] text-rigverse-muted text-center">
                        Each retailer opens in a new tab. Payment is made on their secure checkout.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
