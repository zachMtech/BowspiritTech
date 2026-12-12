import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  Factory,
  FlaskConical,
  Hammer,
  Lock,
  Package,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Truck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type {
  EmployeeRoleSpec,
  FactoryApiResponse,
  MaterialId,
  MaterialSpec,
  QualityTier,
} from '@bowspirit/shared/gaming';
import type { GameModuleProps } from '../../types.js';
import '../../styles/gaming.css';

const ORDER_QTYS = [1, 3, 5, 10, 20];

function tierKey(tier: QualityTier): 'tier1' | 'tier2' | 'tier3' {
  return tier === 1 ? 'tier1' : tier === 2 ? 'tier2' : 'tier3';
}

function materialName(materials: MaterialSpec[], id: MaterialId): string {
  return materials.find((m) => m.id === id)?.name ?? id;
}

function roleTitle(roles: EmployeeRoleSpec[], roleId: string): string {
  return roles.find((r) => r.id === roleId)?.title ?? roleId;
}

function roleSalary(roles: EmployeeRoleSpec[], roleId: string): number {
  return roles.find((r) => r.id === roleId)?.dailySalary ?? 0;
}

function FactoryTestingBanner() {
  return (
    <div className="factory-beta-banner" role="note">
      <FlaskConical size={18} style={{ flexShrink: 0, marginTop: 1 }} />
      <div>
        <strong className="mono" style={{ fontSize: '0.8rem', letterSpacing: '0.04em' }}>
          IN TESTING · WORK IN PROGRESS
        </strong>
        <p style={{ margin: '2px 0 0', fontSize: '0.84rem', lineHeight: 1.45 }}>
          Cabinet Factory is an active build currently in testing — not a finished product. Game balance, mechanics,
          UI, and AWS backend features are actively evolving as I continue building it out.
        </p>
      </div>
    </div>
  );
}

export function CabinetFactoryGame({ session, onSelectGame }: GameModuleProps) {
  const { user, apiBaseUrl, getIdToken, onOpenAuth } = session;
  const apiUrl = apiBaseUrl.replace(/\/+$/, '');

  const [data, setData] = useState<FactoryApiResponse | null>(null);
  const [orderQty, setOrderQty] = useState<Record<MaterialId, number>>({
    american_particle_board: 3,
    vietnamese_plywood: 3,
    american_plywood: 2,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetInput, setResetInput] = useState('');

  const loadState = useCallback(async () => {
    if (!user || !apiUrl) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) return;
      const res = await fetch(`${apiUrl}/factory/state`, {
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
  }, [user, apiUrl, getIdToken]);

  useEffect(() => {
    if (user) {
      void loadState();
    } else {
      setData(null);
    }
  }, [user, loadState]);

  const sendAction = async (body: Record<string, unknown>) => {
    if (!user || !apiUrl) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getIdToken();
      if (!token) {
        setError('Session expired — please sign in again.');
        return;
      }
      const res = await fetch(`${apiUrl}/factory/action`, {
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <FactoryTestingBanner />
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
            <strong>American Plywood</strong> from competing vendors, hire shop crew on daily payroll, install
            in-house 2D cut optimization &amp; EDI automation upgrades, fulfill retail contracts before SLA
            chargebacks hit, and take your profits right back to the Blackjack table anytime.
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
          {onSelectGame && (
            <button type="button" className="btn btn-secondary" onClick={() => onSelectGame('blackjack')}>
              Play Free Blackjack Hand First
              <ArrowRight size={15} />
            </button>
          )}
        </div>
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
  const employeeRoles = data.employeeRoles ?? [];
  const shopUpgrades = data.shopUpgrades ?? [];
  const employees = factory.employees ?? [];
  const upgrades = factory.upgrades ?? [];
  const dailyPayroll = factory.dailyPayroll ?? 0;
  const totalDailyBurn = factory.dailyOverhead + dailyPayroll;
  const maxActiveContracts = factory.maxActiveContracts ?? 3;
  const remainingCapacity = Math.max(0, factory.dailyCapacity - factory.builtToday);
  const netProfit = factory.totalRevenue - factory.totalExpenses;
  const hasCutOptimizer = upgrades.includes('cut_optimizer');
  const craftsmenCount = employees.filter((e) => e.roleId === 'master_craftsman').length;
  const hasEdiAutomation = upgrades.includes('edi_automation');

  const findEligibleShipTier = (minTier: QualityTier, qty: number): QualityTier | null => {
    for (const t of [1, 2, 3] as QualityTier[]) {
      if (t >= minTier && (factory.finishedInventory[tierKey(t)] ?? 0) >= qty) {
        return t;
      }
    }
    return null;
  };

  const previewPayout = (basePayout: number, channelType: string, tier: QualityTier) => {
    let bonusPct = 0;
    if (tier >= 2) bonusPct += craftsmenCount * 10;
    if (hasEdiAutomation && (channelType === 'bigbox' || channelType === 'luxury')) bonusPct += 15;
    return {
      amount: Math.round(basePayout * (1 + bonusPct / 100)),
      bonusPct,
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <FactoryTestingBanner />
      <div className="factory-topbar">
        <div className="factory-kpis mono">
          <div className="factory-kpi">
            <span className="factory-kpi-label">SHARED CREDITS</span>
            <strong
              style={{
                color: 'var(--amber)',
                fontSize: '1.25rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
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
            <span className="factory-kpi-label">DAILY BURN</span>
            <strong style={{ color: 'var(--amber)' }}>-{totalDailyBurn} cr/d</strong>
            <span className="factory-kpi-label" style={{ letterSpacing: '0.02em' }}>
              {factory.dailyOverhead} lease + {dailyPayroll} payroll
            </span>
          </div>
          <div className="factory-kpi">
            <span className="factory-kpi-label">CREW · UPGRADES</span>
            <strong>
              {employees.length} · {upgrades.length}/{shopUpgrades.length}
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
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => {
              setResetInput('');
              setResetModalOpen(true);
            }}
            title="Reset your Cabinet Factory back to Day 1"
          >
            <RotateCcw size={14} />
            Reset Plant
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void sendAction({ action: 'next_day' })}
          >
            <Calendar size={15} />
            {busy ? 'Advancing…' : `End Day ${factory.day} (-${totalDailyBurn} cr)`}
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
              <strong>1,000 credits</strong>, ship finished cabinets, or release crew to cut daily payroll.
            </p>
          </div>
          <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void loadState()}>
            <RefreshCw size={14} />
            Check Balance
          </button>
        </div>
      )}

      <div className="factory-grid">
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
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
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
            {employees.length === 0 && (
              <div className="auth-banner auth-banner-error" style={{ marginBottom: 10 }}>
                <AlertTriangle size={15} />
                <span>
                  Shop floor paused — at least <strong>1 employee</strong> is required on staff to build cabinets.
                  Hire crew below to resume production.
                </span>
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {materials.map((mat) => {
                const onHand = factory.rawInventory[mat.id] ?? 0;
                const maxBuildable = Math.min(onHand, remainingCapacity);
                return (
                  <div key={mat.id} className="factory-subcard">
                    <div className="card-top">
                      <div>
                        <strong style={{ fontSize: '0.9rem' }}>Tier {mat.tier} Cabinets</strong>
                        <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                          Uses {mat.name}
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

          {hasCutOptimizer && (
            <div className="factory-row mono" style={{ borderColor: 'rgba(52, 211, 153, 0.4)' }}>
              <span style={{ color: 'var(--green)' }}>2D Cut Optimizer Yield</span>
              <strong>{factory.yieldProgress ?? 0} / 4 toward +1 free sheet</strong>
            </div>
          )}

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

        <div className="card" style={{ gap: 14 }}>
          <div className="card-top">
            <span className="badge badge-green mono">
              <Building2 size={12} />
              3. Customer Orders &amp; SLAs
            </span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              Active: {factory.activeContracts.length}/{maxActiveContracts}
            </span>
          </div>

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
                  const payoutInfo = previewPayout(c.totalPayout, c.channelType, shipTier ?? c.minTier);

                  return (
                    <div
                      key={c.contractId}
                      className="factory-subcard"
                      style={{ borderColor: daysLeft <= 1 ? 'rgba(244, 63, 94, 0.55)' : undefined }}
                    >
                      <div className="card-top">
                        <strong style={{ fontSize: '0.9rem' }}>{c.customerName}</strong>
                        <span className="badge badge-green mono">
                          +{payoutInfo.amount} cr{payoutInfo.bonusPct > 0 ? ` (+${payoutInfo.bonusPct}%)` : ''}
                        </span>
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
                          ? `Ship ${c.quantity}× Tier ${shipTier} (+${payoutInfo.amount} cr)`
                          : `Need ${c.quantity}× Tier ${c.minTier}+ Finished`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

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
                      disabled={busy || factory.activeContracts.length >= maxActiveContracts}
                      style={{
                        padding: '5px 10px',
                        fontSize: '0.76rem',
                        opacity: factory.activeContracts.length >= maxActiveContracts ? 0.45 : 1,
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

      {/* Part 2: Crew & Daily Payroll + Plant CapEx Upgrades */}
      <div className="factory-ops-grid">
        <div className="card" style={{ gap: 14 }}>
          <div className="card-top">
            <span className="badge badge-cyan mono">
              <Users size={12} />
              4. Shop Crew, Payroll &amp; Lease
            </span>
            <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--amber)' }}>
              Burn: -{totalDailyBurn} cr/day
            </span>
          </div>

          <div className="factory-row mono" style={{ borderColor: 'rgba(245, 158, 11, 0.35)' }}>
            <span>
              <strong>Building Lease</strong> · Fixed shop rent (minimum daily burn)
            </span>
            <span style={{ color: 'var(--amber)', fontWeight: 700 }}>-{factory.dailyOverhead} cr/d</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {employeeRoles.map((role) => {
              const hiredCount = employees.filter((e) => e.roleId === role.id).length;
              const atMax = hiredCount >= role.maxCount;
              const canAfford = balance >= role.hireCost;

              return (
                <div key={role.id} className="factory-subcard">
                  <div className="card-top">
                    <strong style={{ fontSize: '0.92rem' }}>{role.title}</strong>
                    <span className="badge badge-cyan mono">
                      {hiredCount}/{role.maxCount} on staff
                    </span>
                  </div>
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
                    Salary: <strong style={{ color: 'var(--amber)' }}>-{role.dailySalary} cr/day</strong>
                    {role.capacityBonus > 0 && ` · +${role.capacityBonus} cap/day`}
                    {role.contractSlotBonus > 0 && ` · +${role.contractSlotBonus} contract slot`}
                    {role.chargebackReductionPct > 0 && ` · -${role.chargebackReductionPct}% chargebacks`}
                    {role.qualityRevenueBonusPct > 0 && ` · +${role.qualityRevenueBonusPct}% T2/T3 payout`}
                  </div>
                  <p className="card-summary" style={{ fontSize: '0.78rem', margin: '2px 0 6px' }}>
                    {role.description}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy || atMax || !canAfford}
                      style={{
                        padding: '5px 11px',
                        fontSize: '0.76rem',
                        opacity: atMax || !canAfford ? 0.45 : 1,
                      }}
                      onClick={() => void sendAction({ action: 'hire_employee', roleId: role.id })}
                    >
                      <UserPlus size={13} />
                      {atMax ? 'Role Full' : `Hire (${role.hireCost} cr)`}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--text-subtle)', marginBottom: 8 }}>
              ACTIVE ROSTER ({employees.length}) · LIFETIME PAYROLL PAID:{' '}
              {(factory.totalPayrollPaid ?? 0).toLocaleString()} CR
            </div>
            {employees.length === 0 ? (
              <p className="card-summary" style={{ fontSize: '0.8rem' }}>
                No crew on staff! You still pay the <strong>{factory.dailyOverhead} cr/day building lease</strong>,
                and you need at least 1 employee hired to build cabinets.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {employees.map((emp) => (
                  <div key={emp.employeeId} className="factory-row mono">
                    <span>
                      <strong>{emp.name}</strong> · {roleTitle(employeeRoles, emp.roleId)} (
                      <span style={{ color: 'var(--amber)' }}>-{roleSalary(employeeRoles, emp.roleId)} cr/d</span>)
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      style={{ padding: '4px 8px', fontSize: '0.72rem' }}
                      onClick={() => void sendAction({ action: 'fire_employee', employeeId: emp.employeeId })}
                    >
                      <UserMinus size={12} />
                      Release
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="card" style={{ gap: 14 }}>
          <div className="card-top">
            <span className="badge badge-green mono">
              <Cpu size={12} />
              5. Plant Systems &amp; CapEx Upgrades
            </span>
            <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              One-time · $0 payroll
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {shopUpgrades.map((upg) => {
              const owned = upgrades.includes(upg.id);
              const canAfford = balance >= upg.cost;

              return (
                <div
                  key={upg.id}
                  className="factory-subcard"
                  style={{ borderColor: owned ? 'rgba(52, 211, 153, 0.5)' : undefined }}
                >
                  <div className="card-top">
                    <strong style={{ fontSize: '0.94rem' }}>{upg.name}</strong>
                    {owned ? (
                      <span className="badge badge-green mono">
                        <CheckCircle2 size={12} />
                        Installed
                      </span>
                    ) : (
                      <span className="badge badge-amber mono">{upg.cost} cr</span>
                    )}
                  </div>
                  <p className="card-summary" style={{ fontSize: '0.8rem', margin: '4px 0 8px' }}>
                    {upg.description}
                  </p>
                  {!owned && (
                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={busy || !canAfford}
                        style={{
                          padding: '6px 12px',
                          fontSize: '0.78rem',
                          opacity: canAfford ? 1 : 0.45,
                        }}
                        onClick={() => void sendAction({ action: 'buy_upgrade', upgradeId: upg.id })}
                      >
                        Install ({upg.cost} cr)
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)' }}>
              <strong>Scaling Tip:</strong> Once your daily shop capacity reaches 12+ and 20+ units, the daily
              Customer Order Board automatically scales up order volumes so your crew stays busy!
            </div>
          </div>
        </div>
      </div>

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
                  <span className={`badge ${evt.deltaCredits >= 0 ? 'badge-green' : 'badge-amber'}`}>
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

      {resetModalOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="factory-reset-title"
          onClick={() => !busy && setResetModalOpen(false)}
        >
          <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close"
              aria-label="Close reset dialog"
              disabled={busy}
              onClick={() => setResetModalOpen(false)}
            >
              <X size={18} />
            </button>

            <div className="auth-card" style={{ gap: 14 }}>
              <div className="auth-card-header">
                <span className="badge badge-amber mono" style={{ width: 'fit-content' }}>
                  <AlertTriangle size={12} />
                  Confirm Plant Reset
                </span>
                <h3 id="factory-reset-title">Reset Cabinet Factory to Day 1?</h3>
                <p className="card-summary" style={{ fontSize: '0.86rem', margin: 0 }}>
                  This clears your current day, inventory, open POs, active contracts, hired crew, shop upgrades,
                  and factory P&amp;L, and restarts Day 1 with 1 starter Shop Apprentice and 2 sheets of American
                  Particle Board. <strong>Your shared Bowspirit Credits wallet balance stays intact.</strong>
                </p>
              </div>

              <form
                className="auth-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (resetInput.trim().toLowerCase() !== 'reset' || busy) return;
                  void sendAction({ action: 'reset_factory', confirmation: resetInput.trim() }).then(() => {
                    setResetModalOpen(false);
                    setResetInput('');
                  });
                }}
              >
                <label className="field">
                  <span>
                    Type <strong className="mono">reset</strong> below to confirm
                  </span>
                  <input
                    type="text"
                    value={resetInput}
                    onChange={(e) => setResetInput(e.target.value)}
                    placeholder="reset"
                    autoComplete="off"
                    autoFocus
                  />
                </label>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => setResetModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busy || resetInput.trim().toLowerCase() !== 'reset'}
                    style={{
                      background:
                        resetInput.trim().toLowerCase() === 'reset'
                          ? 'linear-gradient(135deg, #f43f5e, #e11d48)'
                          : undefined,
                      color: resetInput.trim().toLowerCase() === 'reset' ? '#ffffff' : undefined,
                      opacity: resetInput.trim().toLowerCase() === 'reset' ? 1 : 0.45,
                    }}
                  >
                    <RotateCcw size={14} />
                    {busy ? 'Resetting…' : 'Reset Cabinet Factory'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
