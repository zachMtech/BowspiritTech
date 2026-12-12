import { randomInt } from 'node:crypto';

export type MaterialId = 'american_particle_board' | 'vietnamese_plywood' | 'american_plywood';
export type QualityTier = 1 | 2 | 3;

export interface MaterialSpec {
  id: MaterialId;
  name: string;
  vendor: string;
  tier: QualityTier;
  tierLabel: string;
  unitCost: number;
  leadTimeDays: number;
  description: string;
}

export interface PurchaseOrder {
  poId: string;
  materialId: MaterialId;
  quantity: number;
  totalCost: number;
  orderedDay: number;
  arrivesOnDay: number;
}

export interface CustomerContract {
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

export interface FactoryEvent {
  id: string;
  day: number;
  type:
    | 'PO_CREATED'
    | 'PO_RECEIVED'
    | 'PRODUCTION_COMPLETED'
    | 'CONTRACT_ACCEPTED'
    | 'ORDER_SHIPPED'
    | 'SLA_CHARGEBACK'
    | 'SHIFT_CLOSED';
  summary: string;
  deltaCredits?: number;
  timestamp: string;
}

export interface FactoryState {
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
