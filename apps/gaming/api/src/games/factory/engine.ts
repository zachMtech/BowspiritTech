import { randomInt } from 'node:crypto';
import type {
  CustomerContract,
  FactoryEvent,
  FactoryState,
  MaterialId,
  MaterialSpec,
  QualityTier,
} from '@bowspirit/shared/gaming';

export const MATERIALS: Record<MaterialId, MaterialSpec> = {
  american_particle_board: {
    id: 'american_particle_board',
    name: 'American Particle Board',
    vendor: 'Value Bulk Panel Co.',
    tier: 1,
    tierLabel: 'Tier 1 · Economy',
    unitCost: 45,
    leadTimeDays: 2,
    description: 'Low-cost domestic composite sheets. Great margin on budget & RTA orders.',
  },
  vietnamese_plywood: {
    id: 'vietnamese_plywood',
    name: 'Vietnamese Plywood',
    vendor: 'Pacific Import Millwork',
    tier: 2,
    tierLabel: 'Tier 2 · Standard',
    unitCost: 75,
    leadTimeDays: 3,
    description: 'Solid mid-grade import plywood. Longer 3-day overseas lead time—plan ahead!',
  },
  american_plywood: {
    id: 'american_plywood',
    name: 'American Plywood',
    vendor: 'Domestic Hardwood & Ply',
    tier: 3,
    tierLabel: 'Tier 3 · Premium',
    unitCost: 120,
    leadTimeDays: 1,
    description: 'Top-grade domestic plywood with 1-day truck delivery for high-margin rush orders.',
  },
};

export const MATERIAL_LIST: MaterialSpec[] = [
  MATERIALS.american_particle_board,
  MATERIALS.vietnamese_plywood,
  MATERIALS.american_plywood,
];

export const BASE_DAILY_CAPACITY = 6;
export const BASE_DAILY_OVERHEAD = 25;
export const MAX_ACTIVE_CONTRACTS = 3;

export interface FactoryActionInput {
  action?: string;
  materialId?: MaterialId;
  quantity?: number;
  contractId?: string;
  shipTier?: QualityTier;
}

export type FactoryActionResult =
  | {
      ok: true;
      factory: FactoryState;
      newBalance: number;
      notice: string;
    }
  | {
      ok: false;
      statusCode: 400 | 404;
      error: string;
    };

export function tierToKey(tier: QualityTier): 'tier1' | 'tier2' | 'tier3' {
  if (tier === 1) return 'tier1';
  if (tier === 2) return 'tier2';
  return 'tier3';
}

function makeId(prefix: string): string {
  return `${prefix}-${randomInt(10000, 99999)}`;
}

export function generateContractBoard(day: number): CustomerContract[] {
  const discountQty = randomInt(3, 7);
  const discountUnit = randomInt(85, 102);

  const bigboxQty = randomInt(4, 9);
  const bigboxUnit = randomInt(142, 168);

  const luxuryQty = randomInt(2, 6);
  const luxuryUnit = randomInt(215, 255);

  const rushQty = randomInt(2, 5);
  const rushUnit = randomInt(165, 190);

  return [
    {
      contractId: makeId('SO'),
      customerName: 'Value RTA Outlet',
      channelType: 'discount',
      minTier: 1,
      quantity: discountQty,
      unitPrice: discountUnit,
      totalPayout: discountQty * discountUnit,
      chargebackPenalty: 40,
      leadTimeDays: 5,
    },
    {
      contractId: makeId('SO'),
      customerName: 'Big-Box Retail (.COM / SOS)',
      channelType: 'bigbox',
      minTier: 2,
      quantity: bigboxQty,
      unitPrice: bigboxUnit,
      totalPayout: bigboxQty * bigboxUnit,
      chargebackPenalty: 150,
      leadTimeDays: 4,
    },
    {
      contractId: makeId('SO'),
      customerName: 'Coastal Custom Showroom',
      channelType: 'luxury',
      minTier: 3,
      quantity: luxuryQty,
      unitPrice: luxuryUnit,
      totalPayout: luxuryQty * luxuryUnit,
      chargebackPenalty: 180,
      leadTimeDays: 3,
    },
    {
      contractId: makeId('SO'),
      customerName: day % 2 === 0 ? 'National DFC Replenishment' : 'Express Builder Dropship',
      channelType: 'bigbox',
      minTier: 2,
      quantity: rushQty,
      unitPrice: rushUnit,
      totalPayout: rushQty * rushUnit,
      chargebackPenalty: 120,
      leadTimeDays: 3,
    },
  ];
}

export function createInitialFactoryState(): FactoryState {
  const now = new Date().toISOString();
  return {
    day: 1,
    dailyCapacity: BASE_DAILY_CAPACITY,
    builtToday: 0,
    dailyOverhead: BASE_DAILY_OVERHEAD,
    rawInventory: {
      american_particle_board: 2,
      vietnamese_plywood: 0,
      american_plywood: 0,
    },
    finishedInventory: {
      tier1: 0,
      tier2: 0,
      tier3: 0,
    },
    openPOs: [],
    availableContracts: generateContractBoard(1),
    activeContracts: [],
    contractsCompleted: 0,
    chargebacksCount: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    events: [
      {
        id: makeId('EVT'),
        day: 1,
        type: 'SHIFT_CLOSED',
        summary: 'Factory opened on Day 1 with 2 starter sheets of American Particle Board.',
        timestamp: now,
      },
    ],
  };
}

export function pushFactoryEvent(
  state: FactoryState,
  event: Omit<FactoryEvent, 'id' | 'day' | 'timestamp'>,
) {
  state.events = [
    {
      ...event,
      id: makeId('EVT'),
      day: state.day,
      timestamp: new Date().toISOString(),
    },
    ...state.events,
  ].slice(0, 14);
}

/**
 * Pure turn-based Cabinet Factory domain reducer.
 * Zero AWS dependencies so every procurement, manufacturing, fulfillment, and shift-close rule
 * can be unit-tested directly without DynamoDB mocks.
 */
export function applyFactoryAction(
  currentState: FactoryState,
  currentBalance: number,
  input: FactoryActionInput,
): FactoryActionResult {
  const factory: FactoryState = structuredClone(currentState);
  const { action } = input;

  if (action === 'order_material') {
    const spec = input.materialId ? MATERIALS[input.materialId] : undefined;
    const qty = Math.floor(Number(input.quantity ?? 0));

    if (!spec) {
      return { ok: false, statusCode: 400, error: 'Unknown material selected.' };
    }
    if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
      return { ok: false, statusCode: 400, error: 'Order quantity must be between 1 and 25 sheets.' };
    }

    const totalCost = spec.unitCost * qty;
    if (currentBalance < totalCost) {
      return {
        ok: false,
        statusCode: 400,
        error: `Insufficient credits. Need ${totalCost.toLocaleString()} credits (balance: ${currentBalance.toLocaleString()}).`,
      };
    }

    const arrivesOnDay = factory.day + spec.leadTimeDays;
    const poId = `PO-${factory.day}${randomInt(100, 1000)}`;
    factory.openPOs.push({
      poId,
      materialId: spec.id,
      quantity: qty,
      totalCost,
      orderedDay: factory.day,
      arrivesOnDay,
    });
    factory.totalExpenses += totalCost;

    pushFactoryEvent(factory, {
      type: 'PO_CREATED',
      summary: `${poId}: Ordered ${qty}× ${spec.name} from ${spec.vendor} (arrives Day ${arrivesOnDay}).`,
      deltaCredits: -totalCost,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance - totalCost,
      notice: `${poId} placed — arrives on Day ${arrivesOnDay}.`,
    };
  }

  if (action === 'build_cabinets') {
    const spec = input.materialId ? MATERIALS[input.materialId] : undefined;
    const qty = Math.floor(Number(input.quantity ?? 0));

    if (!spec) {
      return { ok: false, statusCode: 400, error: 'Unknown material selected.' };
    }
    if (!Number.isFinite(qty) || qty < 1) {
      return { ok: false, statusCode: 400, error: 'Build quantity must be at least 1 cabinet.' };
    }

    const remainingCapacity = factory.dailyCapacity - factory.builtToday;
    if (qty > remainingCapacity) {
      return {
        ok: false,
        statusCode: 400,
        error:
          remainingCapacity <= 0
            ? 'Shop capacity reached for today. Click End Day / Next Shift to reset capacity.'
            : `Only ${remainingCapacity} unit(s) of shop capacity left today.`,
      };
    }

    const onHand = factory.rawInventory[spec.id] ?? 0;
    if (qty > onHand) {
      return {
        ok: false,
        statusCode: 400,
        error: `Not enough ${spec.name} on hand (${onHand} sheet(s) available).`,
      };
    }

    factory.rawInventory[spec.id] = onHand - qty;
    const tKey = tierToKey(spec.tier);
    factory.finishedInventory[tKey] = (factory.finishedInventory[tKey] ?? 0) + qty;
    factory.builtToday += qty;

    pushFactoryEvent(factory, {
      type: 'PRODUCTION_COMPLETED',
      summary: `Built ${qty}× Tier ${spec.tier} cabinet(s) from ${spec.name}.`,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance,
      notice: `Built ${qty}× Tier ${spec.tier} cabinet(s) on the floor.`,
    };
  }

  if (action === 'accept_contract') {
    if (factory.activeContracts.length >= MAX_ACTIVE_CONTRACTS) {
      return {
        ok: false,
        statusCode: 400,
        error: `You can only hold ${MAX_ACTIVE_CONTRACTS} active customer contracts at once.`,
      };
    }

    const idx = factory.availableContracts.findIndex((c) => c.contractId === input.contractId);
    if (idx === -1) {
      return { ok: false, statusCode: 404, error: 'Contract is no longer available on the board.' };
    }

    const [picked] = factory.availableContracts.splice(idx, 1);
    picked.acceptedOnDay = factory.day;
    picked.dueOnDay = factory.day + picked.leadTimeDays;
    factory.activeContracts.push(picked);

    pushFactoryEvent(factory, {
      type: 'CONTRACT_ACCEPTED',
      summary: `Accepted ${picked.contractId} (${picked.customerName}): ${picked.quantity}× Tier ${picked.minTier}+ due Day ${picked.dueOnDay}.`,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance,
      notice: `Accepted ${picked.contractId} — ship by Day ${picked.dueOnDay}.`,
    };
  }

  if (action === 'ship_contract') {
    const idx = factory.activeContracts.findIndex((c) => c.contractId === input.contractId);
    if (idx === -1) {
      return { ok: false, statusCode: 404, error: 'Active contract not found.' };
    }

    const contract = factory.activeContracts[idx];
    const chosenTier: QualityTier =
      input.shipTier === 1 || input.shipTier === 2 || input.shipTier === 3
        ? input.shipTier
        : contract.minTier;

    if (chosenTier < contract.minTier) {
      return {
        ok: false,
        statusCode: 400,
        error: `${contract.customerName} requires Tier ${contract.minTier}+ quality cabinets.`,
      };
    }

    const tKey = tierToKey(chosenTier);
    const availableFinished = factory.finishedInventory[tKey] ?? 0;
    if (availableFinished < contract.quantity) {
      return {
        ok: false,
        statusCode: 400,
        error: `Need ${contract.quantity}× Tier ${chosenTier} finished cabinets to ship (${availableFinished} ready).`,
      };
    }

    factory.finishedInventory[tKey] = availableFinished - contract.quantity;
    factory.activeContracts.splice(idx, 1);
    factory.contractsCompleted += 1;
    factory.totalRevenue += contract.totalPayout;

    pushFactoryEvent(factory, {
      type: 'ORDER_SHIPPED',
      summary: `Shipped ${contract.contractId} (${contract.quantity}× Tier ${chosenTier}) to ${contract.customerName} — ASN & 810 invoiced!`,
      deltaCredits: contract.totalPayout,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance + contract.totalPayout,
      notice: `Shipped ${contract.contractId}! Earned +${contract.totalPayout.toLocaleString()} credits.`,
    };
  }

  if (action === 'next_day') {
    factory.day += 1;
    factory.builtToday = 0;

    let newBalance = currentBalance;
    const notes: string[] = [];

    const stillInTransit = [];
    for (const po of factory.openPOs) {
      if (po.arrivesOnDay <= factory.day) {
        factory.rawInventory[po.materialId] =
          (factory.rawInventory[po.materialId] ?? 0) + po.quantity;
        const spec = MATERIALS[po.materialId];
        pushFactoryEvent(factory, {
          type: 'PO_RECEIVED',
          summary: `${po.poId} received at dock: +${po.quantity}× ${spec.name} added to inventory.`,
        });
        notes.push(`Received ${po.quantity}× ${spec.name}`);
      } else {
        stillInTransit.push(po);
      }
    }
    factory.openPOs = stillInTransit;

    const overheadPaid = Math.min(newBalance, factory.dailyOverhead);
    newBalance -= overheadPaid;
    factory.totalExpenses += overheadPaid;

    const remainingContracts = [];
    for (const c of factory.activeContracts) {
      if (c.dueOnDay && factory.day > c.dueOnDay) {
        const penalty = Math.min(newBalance, c.chargebackPenalty);
        newBalance -= penalty;
        factory.totalExpenses += penalty;
        factory.chargebacksCount += 1;
        pushFactoryEvent(factory, {
          type: 'SLA_CHARGEBACK',
          summary: `Missed SLA on ${c.contractId} (${c.customerName})! Retail compliance chargeback applied.`,
          deltaCredits: -penalty,
        });
        notes.push(`SLA chargeback -${penalty} cr (${c.customerName})`);
      } else {
        remainingContracts.push(c);
      }
    }
    factory.activeContracts = remainingContracts;
    factory.availableContracts = generateContractBoard(factory.day);

    pushFactoryEvent(factory, {
      type: 'SHIFT_CLOSED',
      summary: `Day ${factory.day} shift started. Shop overhead -${overheadPaid} credits; capacity reset to ${factory.dailyCapacity}.`,
      deltaCredits: overheadPaid > 0 ? -overheadPaid : undefined,
    });

    const notice =
      notes.length > 0
        ? `Day ${factory.day}: ${notes.join(' · ')} (overhead -${overheadPaid} cr).`
        : `Day ${factory.day} started — shop overhead -${overheadPaid} cr, fresh contracts posted.`;

    return {
      ok: true,
      factory,
      newBalance,
      notice,
    };
  }

  return { ok: false, statusCode: 400, error: `Unknown factory action: ${String(action)}` };
}
