import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  Clock,
  Coins,
  Factory,
  Hammer,
  Lock,
  Package,
  RefreshCw,
  ShoppingCart,
  Truck,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';

type MaterialId = 'american_particle_board' | 'vietnamese_plywood' | 'american_plywood';
type QualityTier = 1 | 2 | 3;

interface MaterialSpec {
  id: MaterialId;
  name: string;
  vendor: string;
  tier: QualityTier;
  tierLabel: string;
  unitCost: number;
  leadTimeDays: number;
  description: string;
}

interface PurchaseOrder {
  poId: string;
  materialId: MaterialId;
  quantity: number;
  totalCost: number;
  orderedDay: number;
  arrivesOnDay: number;
}

interface CustomerContract {
  contractId: string;
  customerName: string;
  channelType: 'discount' | 'bigbox' | 'luxury';
  minTier: QualityTier;
  quantity: number;
  unitPrice: number;
  totalPayout: number;
  chargebackPenalty: number;
  leadTimeDays: number;
  dueOnDay?: number;
  acceptedOnDay?: number;
}

interface FactoryEvent {
  id: string;
  day: number;
  type: string;
  summary: string;
  deltaCredits?: number;
  timestamp: string;
}

interface FactoryState {
  day: number;
  dailyCapacity: number;
  builtToday: number;
  dailyOverhead: number;
  rawInventory: Record<MaterialId, number>;
  finishedInventory: Record<'tier1' | 'tier2' | 'tier3', number>;
  openPOs: PurchaseOrder[];
  availableContracts: CustomerContract[];
  activeContracts: CustomerContract[];
  contractsCompleted: number;
  chargebacksCount: number;
  totalRevenue: number;
  totalExpenses: number;
  events: FactoryEvent[];
}

interface FactoryApiResponse {
  balance: number;
  peakBalance: number;
  outOfCredits: boolean;
  lastRefillAt: string | null;
  materials: MaterialSpec[];
  factory: FactoryState;
  notice: string | null;
  error?: string;
}

interface CabinetFactoryGameProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
  onSwitchToBlackjack?: () => void;
}

const GAME_API_URL = (import.meta.env.VITE_GAME_API_URL || '').replace(/\/+$/, '');
const ORDER_QTYS = [1, 3, 5, 10];

function tierKey(tier: QualityTier): 'tier1' | 'tier2' | 'tier3' {
  return tier === 1 ? 'tier1' : tier === 2 ? 'tier2' : 'tier3';
}

function materialName(materials: MaterialSpec[], id: MaterialId): string {
  return materials.find((m) => m.id === id)?.name ?? id;
}

export function CabinetFactoryGame({ onOpenAuth, onSwitchToBlackjack }: CabinetFactoryGameProps) {
  const { user, getIdToken } = useAuth();
  const [data, setData] = useState<FactoryApiResponse | null>(null);
  const [orderQty, setOrderQty] = useState<Record<MaterialId, number>>({
    american_particle_board: 3,
    vietnamese_plywood: 3,
    american_plywood: 2,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadState = useCallback(async () => {
    if (!user || !GAME_API_URL) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`${GAME_API_URL}/factory/state`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = (await res.json()) as FactoryApiResponse;
      if (!res.ok) {
        setError(payload.error || 'Unable to load factory state.');
        return;
      }
      setData(payload);
    } catch {
      setError('Could not reach the Cabinet Factory AWS API.');
    } finally {
      setBusy(false);
    }
  }, [user, getIdToken]);

  useEffect(() => {
    if (user) {
      void loadState();
    } else {
      setData(null);
    }
  }, [user, loadState]);

  const sendAction = async (body: Record<string, unknown>) => {
    if (!user || !GAME_API_URL) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired — please sign in again.');
        return;
      }
      const res = await fetch(`${GAME_API_URL}/factory/action`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const payload = (await res.json()) as FactoryApiResponse;
      if (!res.ok) {
        setError(payload.error || 'Action failed.');
        return;
      }
      setData(payload);
      if (payload.notice) setNotice(payload.notice);
    } catch {
      setError('Network error executing factory action.');
    } finally {
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="card" style={{ gap: 18, padding: 28 }}>
        <div className="card-top">
          <span className="badge badge-amber mono">
            <Factory size={12} />
            Turn-Based Supply Chain &amp; ERP Game
          </span>
          <span className="badge badge-cyan mono">Shared DynamoDB Credits</span>
        </div>

        <div>
          <h3 style={{ fontSize: '1.35rem', marginBottom: 6 }}>Bowspirit Cabinet Factory</h3>
          <p className="card-summary" style={{ maxWidth: 740 }}>
            Run a turn-based cabinet plant using your shared Bowspirit Credits bankroll. Procure{' '}
            <strong>American Particle Board</strong>, <strong>Vietnamese Plywood</strong>, and{' '}
            <strong>American Plywood</strong> from competing vendors with real price/quality/lead-time tradeoffs,
            manage on-hand inventory, fulfill retail contracts before SLA chargebacks hit, and take your profits right
            back to the Blackjack table anytime.
          </p>
        </div>

        <div className="labs-grid">
          <div className="about-mini-card">
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--accent)' }}>
              TIER 1 · 2-DAY LEAD · 45 CR
            </span>
            <strong>American Particle Board</strong>
            <p className="card-summary" style={{ fontSize: '0.84rem' }}>
              Low-cost domestic sheets for high-margin budget &amp; RTA outlet orders.
            </p>
          </div>
          <div className="about-mini-card">
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--amber)' }}>
              TIER 2 · 3-DAY LEAD · 75 CR
            </span>
            <strong>Vietnamese Plywood</strong>
            <p className="card-summary" style={{ fontSize: '0.84rem' }}>
              Mid-grade import plywood for Big-Box Retail contracts — requires lead-time planning.
            </p>
          </div>
          <div className="about-mini-card">
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--green)' }}>
              TIER 3 · 1-DAY LEAD · 120 CR
            </span>
            <strong>American Plywood</strong>
            <p className="card-summary" style={{ fontSize: '0.84rem' }}>
              Premium domestic plywood with next-day truck delivery for luxury showroom margins.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primary" onClick={() => onOpenAuth('email')}>
            <Lock size={15} />
            Sign In / Create Account to Open Plant
          </button>
          {onSwitchToBlackjack && (
            <button type="button" className="btn btn-secondary" onClick={onSwitchToBlackjack}>
              Play Free Blackjack Hand First
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="card mono" style={{ color: 'var(--text-muted)' }}>
        {error ? error : 'Loading your Cabinet Factory ledger from AWS DynamoDB…'}
      </div>
    );
  }

  const { factory, materials, balance } = data;
  const remainingCapacity = Math.max(0, factory.dailyCapacity - factory.builtToday);
  const netProfit = factory.totalRevenue - factory.totalExpenses;

  const findEligibleShipTier = (minTier: QualityTier, qty: number): QualityTier | null => {
    for (const t of [1, 2, 3] as QualityTier[]) {
      if (t >= minTier && (factory.finishedInventory[tierKey(t)] ?? 0) >= qty) {
        return t;
      }
    }
    return null;
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Top Command Bar */}
      <div className="factory-topbar">
        <div className="factory-kpis mono">
          <div className="factory-kpi">
            <span className="factory-kpi-label">SHARED CREDITS</span>
            <strong style={{ color: 'var(--amber)', fontSize: '1.25rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Coins size={17} />
              {balance.toLocaleString()}
            </strong>
          </div>
          <div className="factory-kpi">
            <span className="factory-kpi-label">SHIFT / DAY</span>
            <strong>Day {factory.day}</strong>
          </div>
          <div className="factory-kpi">
            <span className="factory-kpi-label">SHOP CAPACITY</span>
            <strong style={{ color: remainingCapacity > 0 ? 'var(--green)' : 'var(--text-subtle)' }}>
              {remainingCapacity} / {factory.dailyCapacity} left
            </strong>
          </div>
          <div className="factory-kpi">
            <span className="factory-kpi-label">SHIPPED · CHARGEBACKS</span>
            <strong>
              {factory.contractsCompleted} ·{' '}
              <span style={{ color: factory.chargebacksCount > 0 ? '#fb7185' : 'var(--green)' }}>
                {factory.chargebacksCount}
              </span>
            </strong>
          </div>
          <div className="factory-kpi">
            <span className="factory-kpi-label">NET FACTORY P&amp;L</span>
            <strong style={{ color: netProfit >= 0 ? 'var(--green)' : '#fb7185' }}>
              {netProfit >= 0 ? '+' : ''}
              {netProfit.toLocaleString()}
            </strong>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {balance <= 0 && (
            <button
              type="button"
              className="btn btn-secondary"
              disabled={busy}
              onClick={() => void loadState()}
              title="Check if the 10-minute EventBridge cron has refilled your balance"
            >
              <RefreshCw size={14} />
              Check 10m Refill
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void sendAction({ action: 'next_day' })}
          >
            <Calendar size={15} />
            {busy ? 'Advancing…' : `End Day ${factory.day} (-${factory.dailyOverhead} cr)`}
          </button>
        </div>
      </div>

      {error && (
        <div className="auth-banner auth-banner-error" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="auth-banner auth-banner-success" role="status">
          <span>{notice}</span>
        </div>
      )}

      {balance <= 0 && (
        <div className="bj-gate-callout">
          <div>
            <span className="badge badge-cyan mono" style={{ marginBottom: 4 }}>
              <Clock size={12} />
              EventBridge 10-Min Refill Active
            </span>
            <p className="card-summary" style={{ margin: 0 }}>
              Out of working capital! Wait for the 10-minute AWS EventBridge cron to refill you to{' '}
              <strong>1,000 credits</strong>, or ship any finished cabinets already in your warehouse.
            </p>
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void loadState()}>
            <RefreshCw size={14} />
            Check Balance
          </button>
        </div>
      )}

      {/* 3-Column Operations Grid */}
      <div className="factory-grid">
        {/* Column 1: Vendor Procurement */}
        <div className="card" style={{ gap: 14 }}>
          <div className="card-top">
            <span className="badge badge-cyan mono">
              <ShoppingCart size={12} />
              1. Vendor Purchasing
            </span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              1 sheet = 1 cabinet
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {materials.map((mat) => {
              const qty = orderQty[mat.id] ?? 3;
              const cost = mat.unitCost * qty;
              const canAfford = balance >= cost;

              return (
                <div key={mat.id} className="factory-subcard">
                  <div className="card-top">
                    <strong style={{ fontSize: '0.95rem' }}>{mat.name}</strong>
                    <span className="badge badge-amber mono">{mat.unitCost} cr</span>
                  </div>
                  <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-subtle)' }}>
                    {mat.vendor} · {mat.tierLabel} ·{' '}
                    <span style={{ color: 'var(--accent)' }}>{mat.leadTimeDays}d lead</span>
                  </div>
                  <p className="card-summary" style={{ fontSize: '0.8rem', margin: '2px 0 6px' }}>
                    {mat.description}
                  </p>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {ORDER_QTYS.map((n) => (
                        <button
                          key={n}
                          type="button"
                          className={`filter-pill mono ${qty === n ? 'active' : ''}`}
                          style={{ padding: '4px 8px', fontSize: '0.74rem' }}
                          onClick={() => setOrderQty((prev) => ({ ...prev, [mat.id]: n }))}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy || !canAfford}
                      style={{ padding: '6px 11px', fontSize: '0.78rem', opacity: canAfford ? 1 : 0.45 }}
                      onClick={() => void sendAction({ action: 'order_material', materialId: mat.id, quantity: qty })}
                    >
                      Buy ({cost} cr)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Open In-Transit POs */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginBottom: 8 }}>
              <Truck size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              IN-TRANSIT PURCHASE ORDERS ({factory.openPOs.length})
            </div>
            {factory.openPOs.length === 0 ? (
              <p className="card-summary" style={{ fontSize: '0.8rem' }}>
                No incoming deliveries scheduled.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {factory.openPOs.map((po) => (
                  <div key={po.poId} className="factory-row mono">
                    <span>
                      <strong>{po.poId}</strong> · {po.quantity}× {materialName(materials, po.materialId)}
                    </span>
                    <span className="badge badge-cyan">
                      Day {po.arrivesOnDay} ({Math.max(0, po.arrivesOnDay - factory.day)}d)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Column 2: Warehouse & Shop Floor Production */}
        <div className="card" style={{ gap: 14 }}>
          <div className="card-top">
            <span className="badge badge-amber mono">
              <Hammer size={12} />
              2. Inventory &amp; Shop Floor
            </span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              Cap: {remainingCapacity}/{factory.dailyCapacity}
            </span>
          </div>

          <div>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginBottom: 8 }}>
              RAW SHEETS ON HAND → BUILD CABINETS
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {materials.map((mat) => {
                const onHand = factory.rawInventory[mat.id] ?? 0;
                const maxBuildable = Math.min(onHand, remainingCapacity);
                return (
                  <div key={mat.id} className="factory-subcard">
                    <div className="card-top">
                      <div>
                        <strong style={{ fontSize: '0.9rem' }}>{mat.name}</strong>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                          Builds Tier {mat.tier} cabinets
                        </div>
                      </div>
                      <span className="badge badge-cyan mono">{onHand} sheets</span>
                    </div>
                    <div style={{ display: 'flex', gap: 8, marginTop: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy || maxBuildable < 1}
                        style={{ padding: '6px 10px', fontSize: '0.78rem', opacity: maxBuildable < 1 ? 0.45 : 1 }}
                        onClick={() => void sendAction({ action: 'build_cabinets', materialId: mat.id, quantity: 1 })}
                      >
                        Build 1
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy || maxBuildable < 1}
                        style={{ padding: '6px 10px', fontSize: '0.78rem', opacity: maxBuildable < 1 ? 0.45 : 1 }}
                        onClick={() =>
                          void sendAction({ action: 'build_cabinets', materialId: mat.id, quantity: maxBuildable })
                        }
                      >
                        Build Max ({maxBuildable})
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginBottom: 8 }}>
              <Package size={12} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              FINISHED CABINETS READY TO SHIP
            </div>
            <div className="factory-finished-grid mono">
              <div className="factory-finished-tile">
                <span>Tier 1</span>
                <strong>{factory.finishedInventory.tier1}</strong>
                <small>Economy</small>
              </div>
              <div className="factory-finished-tile">
                <span>Tier 2</span>
                <strong style={{ color: 'var(--amber)' }}>{factory.finishedInventory.tier2}</strong>
                <small>Standard</small>
              </div>
              <div className="factory-finished-tile">
                <span>Tier 3</span>
                <strong style={{ color: 'var(--green)' }}>{factory.finishedInventory.tier3}</strong>
                <small>Premium</small>
              </div>
            </div>
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              <strong>Pro Tip:</strong> Higher-tier cabinets can fulfill lower-tier contracts in a pinch to dodge a
              retail SLA chargeback!
            </div>
          </div>
        </div>

        {/* Column 3: Customer Contracts & Shipping */}
        <div className="card" style={{ gap: 14 }}>
          <div className="card-top">
            <span className="badge badge-green mono">
              <Building2 size={12} />
              3. Customer Orders &amp; SLAs
            </span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              Active: {factory.activeContracts.length}/3
            </span>
          </div>

          {/* Active Contracts */}
          <div>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginBottom: 8 }}>
              ACTIVE CONTRACTS TO FULFILL
            </div>
            {factory.activeContracts.length === 0 ? (
              <p className="card-summary" style={{ fontSize: '0.8rem' }}>
                Accept a customer contract below to lock in a payout and start fulfilling!
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {factory.activeContracts.map((c) => {
                  const daysLeft = (c.dueOnDay ?? factory.day) - factory.day;
                  const shipTier = findEligibleShipTier(c.minTier, c.quantity);
                  return (
                    <div
                      key={c.contractId}
                      className="factory-subcard"
                      style={{ borderColor: daysLeft <= 1 ? 'rgba(244, 63, 94, 0.55)' : undefined }}
                    >
                      <div className="card-top">
                        <strong style={{ fontSize: '0.9rem' }}>{c.customerName}</strong>
                        <span className="badge badge-green mono">+{c.totalPayout} cr</span>
                      </div>
                      <div className="mono" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        {c.contractId} · {c.quantity}× Tier {c.minTier}+ ·{' '}
                        <span style={{ color: daysLeft <= 1 ? '#fb7185' : 'var(--amber)' }}>
                          Due Day {c.dueOnDay} ({daysLeft}d left)
                        </span>
                      </div>
                      <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                        Late SLA Chargeback: -{c.chargebackPenalty} cr
                      </div>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy || !shipTier}
                        style={{
                          marginTop: 6,
                          padding: '6px 10px',
                          fontSize: '0.78rem',
                          opacity: shipTier ? 1 : 0.45,
                        }}
                        onClick={() =>
                          shipTier &&
                          void sendAction({
                            action: 'ship_contract',
                            contractId: c.contractId,
                            shipTier,
                          })
                        }
                      >
                        {shipTier
                          ? `Ship ${c.quantity}× Tier ${shipTier} (+${c.totalPayout} cr)`
                          : `Need ${c.quantity}× Tier ${c.minTier}+ Finished`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Open Order Board */}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginBottom: 8 }}>
              OPEN CUSTOMER ORDER BOARD (REFRESHES DAILY)
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {factory.availableContracts.map((c) => (
                <div key={c.contractId} className="factory-subcard">
                  <div className="card-top">
                    <strong style={{ fontSize: '0.88rem' }}>{c.customerName}</strong>
                    <span className="badge badge-amber mono">{c.unitPrice} cr/ea</span>
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    {c.quantity}× Tier {c.minTier}+ · {c.leadTimeDays}d SLA · Total{' '}
                    <strong style={{ color: 'var(--green)' }}>{c.totalPayout} cr</strong>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                    <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-subtle)' }}>
                      Chargeback: -{c.chargebackPenalty} cr
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy || factory.activeContracts.length >= 3}
                      style={{
                        padding: '5px 10px',
                        fontSize: '0.76rem',
                        opacity: factory.activeContracts.length >= 3 ? 0.45 : 1,
                      }}
                      onClick={() => void sendAction({ action: 'accept_contract', contractId: c.contractId })}
                    >
                      Accept Order
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live ERP / WMS Event Feed */}
      <div className="card" style={{ gap: 10 }}>
        <div className="card-top">
          <span className="badge badge-cyan mono">Live ERP / WMS Transaction Ledger</span>
          <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)' }}>
            Persisted in AWS DynamoDB · Shared with Blackjack
          </span>
        </div>
        <div className="event-log">
          {factory.events.slice(0, 8).map((evt) => (
            <div key={evt.id} className="event-row">
              <div className="event-row-top mono">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span className="tag">Day {evt.day}</span>
                  <strong style={{ color: 'var(--accent)', fontSize: '0.76rem' }}>{evt.type}</strong>
                </div>
                {typeof evt.deltaCredits === 'number' && (
                  <span
                    className={`badge ${evt.deltaCredits >= 0 ? 'badge-green' : 'badge-amber'}`}
                  >
                    {evt.deltaCredits >= 0 ? '+' : ''}
                    {evt.deltaCredits.toLocaleString()} cr
                  </span>
                )}
              </div>
              <div className="event-row-detail">
                <span>{evt.summary}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
