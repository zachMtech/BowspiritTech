import { randomInt } from 'node:crypto';
import type {
  CustomerContract,
  EmployeeRoleId,
  EmployeeRoleSpec,
  FactoryEvent,
  FactoryState,
  MarketEvent,
  MarketEventId,
  MaterialId,
  MaterialSpec,
  QualityTier,
  ShopUpgradeSpec,
  UpgradeId,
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

export const EMPLOYEE_ROLES: Record<EmployeeRoleId, EmployeeRoleSpec> = {
  apprentice: {
    id: 'apprentice',
    title: 'Shop Apprentice',
    hireCost: 120,
    dailySalary: 35,
    capacityBonus: 4,
    contractSlotBonus: 0,
    chargebackReductionPct: 0,
    qualityRevenueBonusPct: 0,
    maxCount: 4,
    description: 'Handles edge-banding & box assembly. +4 cabinets/day shop capacity.',
  },
  cnc_operator: {
    id: 'cnc_operator',
    title: 'CNC & Panel Saw Operator',
    hireCost: 260,
    dailySalary: 75,
    capacityBonus: 8,
    contractSlotBonus: 0,
    chargebackReductionPct: 0,
    qualityRevenueBonusPct: 0,
    maxCount: 3,
    description: 'Runs high-throughput sheet cutting cells. +8 cabinets/day shop capacity.',
  },
  edi_coordinator: {
    id: 'edi_coordinator',
    title: 'EDI & Logistics Coordinator',
    hireCost: 320,
    dailySalary: 85,
    capacityBonus: 0,
    contractSlotBonus: 1,
    chargebackReductionPct: 25,
    qualityRevenueBonusPct: 0,
    maxCount: 2,
    description: 'Manages retail routing & ASNs. +1 active contract slot & -25% SLA chargebacks.',
  },
  master_craftsman: {
    id: 'master_craftsman',
    title: 'Master Cabinetmaker',
    hireCost: 420,
    dailySalary: 110,
    capacityBonus: 6,
    contractSlotBonus: 0,
    chargebackReductionPct: 0,
    qualityRevenueBonusPct: 10,
    maxCount: 2,
    description: '+6 cabinets/day capacity and +10% payout bonus on Tier 2 & Tier 3 shipments.',
  },
};

export const EMPLOYEE_ROLE_LIST: EmployeeRoleSpec[] = [
  EMPLOYEE_ROLES.apprentice,
  EMPLOYEE_ROLES.cnc_operator,
  EMPLOYEE_ROLES.edi_coordinator,
  EMPLOYEE_ROLES.master_craftsman,
];

export const SHOP_UPGRADES: Record<UpgradeId, ShopUpgradeSpec> = {
  cut_optimizer: {
    id: 'cut_optimizer',
    name: 'In-House 2D Cut Optimizer',
    cost: 450,
    capacityBonus: 0,
    contractSlotBonus: 0,
    revenueBonusPct: 0,
    description:
      'Replaces paid nesting software. Every 4th cabinet built recovers 1 full raw sheet back into inventory.',
  },
  wms_scanners: {
    id: 'wms_scanners',
    name: 'Barcode WMS Scanner Station',
    cost: 600,
    capacityBonus: 5,
    contractSlotBonus: 0,
    revenueBonusPct: 0,
    description: 'Eliminates floor & dock bottlenecks: +5 permanent daily capacity with 0 extra payroll.',
  },
  edi_automation: {
    id: 'edi_automation',
    name: 'Automated EDI 856 / 810 Pipeline',
    cost: 800,
    capacityBonus: 0,
    contractSlotBonus: 1,
    revenueBonusPct: 15,
    description:
      'Auto-transmits retail ASNs & invoices on shipment: +15% payout on Big-Box & Luxury orders and +1 contract slot.',
  },
};

export const SHOP_UPGRADE_LIST: ShopUpgradeSpec[] = [
  SHOP_UPGRADES.cut_optimizer,
  SHOP_UPGRADES.wms_scanners,
  SHOP_UPGRADES.edi_automation,
];

export const MARKET_EVENTS: Record<MarketEventId, MarketEvent> = {
  steady_market: {
    id: 'steady_market',
    title: 'Steady Market Operations',
    severity: 'info',
    description: 'Standard vendor lead times, material pricing, and retail payouts across all channels today.',
  },
  port_congestion: {
    id: 'port_congestion',
    title: 'Port Congestion Alert',
    severity: 'warning',
    description: 'Container backlog at Pacific ports: Vietnamese Plywood orders take +2 extra days (5d lead) today.',
    importLeadTimeDelta: 2,
  },
  domestic_lumber_sale: {
    id: 'domestic_lumber_sale',
    title: 'Domestic Mill Surplus (-20%)',
    severity: 'opportunity',
    description:
      'Domestic suppliers dropped spot rates: American Particle Board and American Plywood are 20% off today!',
    domesticDiscountPct: 20,
  },
  bigbox_rush_bonus: {
    id: 'bigbox_rush_bonus',
    title: 'Big-Box Peak Season (+20%)',
    severity: 'opportunity',
    description: 'Promotional endcap push: all Big-Box Retail shipments earn +20% bonus revenue today!',
    bigboxBonusPct: 20,
  },
  luxury_showroom_boom: {
    id: 'luxury_showroom_boom',
    title: 'Custom Showroom Surge (+25%)',
    severity: 'opportunity',
    description: 'High-end kitchen remodel spike: Coastal Custom Showroom shipments earn +25% bonus payout today!',
    luxuryBonusPct: 25,
  },
};

export function rollDailyMarketEvent(): MarketEvent {
  // 40% steady market, 15% each for the 4 active market events
  const roll = randomInt(0, 100);
  if (roll < 40) return MARKET_EVENTS.steady_market;
  if (roll < 55) return MARKET_EVENTS.port_congestion;
  if (roll < 70) return MARKET_EVENTS.domestic_lumber_sale;
  if (roll < 85) return MARKET_EVENTS.bigbox_rush_bonus;
  return MARKET_EVENTS.luxury_showroom_boom;
}

export function getEffectiveMaterialTerms(
  factory: FactoryState,
  materialId: MaterialId,
): { unitCost: number; leadTimeDays: number; discountPct: number; leadTimeDelta: number } {
  const spec = MATERIALS[materialId];
  const evt = factory.activeMarketEvent ?? MARKET_EVENTS.steady_market;

  let discountPct = 0;
  if (
    evt.domesticDiscountPct &&
    (materialId === 'american_particle_board' || materialId === 'american_plywood')
  ) {
    discountPct = evt.domesticDiscountPct;
  }

  let leadTimeDelta = 0;
  if (evt.importLeadTimeDelta && materialId === 'vietnamese_plywood') {
    leadTimeDelta = evt.importLeadTimeDelta;
  }

  const unitCost = Math.round(spec.unitCost * (1 - discountPct / 100));
  const leadTimeDays = spec.leadTimeDays + leadTimeDelta;
  return { unitCost, leadTimeDays, discountPct, leadTimeDelta };
}

export const BASE_DAILY_CAPACITY = 0;
export const BASE_DAILY_OVERHEAD = 25; // Building lease (credits/day)
export const MAX_ACTIVE_CONTRACTS = 3;
export const CUT_OPTIMIZER_CYCLE = 4;

const CREW_NAMES = [
  'Marcus R.',
  'Elena V.',
  'Devon K.',
  'Sonia M.',
  'Caleb T.',
  'Priya N.',
  'Trevor H.',
  'Nadia B.',
  'Owen D.',
  'Rosa G.',
  'Grant P.',
  'Lin C.',
];

export interface FactoryActionInput {
  action?: string;
  materialId?: MaterialId;
  quantity?: number;
  contractId?: string;
  shipTier?: QualityTier;
  roleId?: EmployeeRoleId;
  employeeId?: string;
  upgradeId?: UpgradeId;
  confirmation?: string;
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

export function recalculateFactoryStats(factory: FactoryState): void {
  let capacity = BASE_DAILY_CAPACITY;
  let payroll = 0;
  let maxContracts = MAX_ACTIVE_CONTRACTS;

  for (const emp of factory.employees) {
    const spec = EMPLOYEE_ROLES[emp.roleId];
    if (!spec) continue;
    capacity += spec.capacityBonus;
    payroll += spec.dailySalary;
    maxContracts += spec.contractSlotBonus;
  }

  for (const upgradeId of factory.upgrades) {
    const spec = SHOP_UPGRADES[upgradeId];
    if (!spec) continue;
    capacity += spec.capacityBonus;
    maxContracts += spec.contractSlotBonus;
  }

  // Shop floor cannot operate without at least one employee on staff
  factory.dailyCapacity = factory.employees.length > 0 ? capacity : 0;
  factory.dailyPayroll = payroll;
  factory.maxActiveContracts = maxContracts;
}

/**
 * Hydrates older Part 1 DynamoDB FactoryState records safely with Part 2 fields.
 */
export function normalizeFactoryState(raw: Partial<FactoryState>): FactoryState {
  const base = createInitialFactoryState();
  const hasEmployeesArray = Array.isArray(raw.employees);
  const merged: FactoryState = {
    ...base,
    ...raw,
    employees: hasEmployeesArray ? raw.employees! : base.employees,
    upgrades: Array.isArray(raw.upgrades) ? raw.upgrades : [],
    activeMarketEvent: raw.activeMarketEvent ?? MARKET_EVENTS.steady_market,
    yieldProgress: typeof raw.yieldProgress === 'number' ? raw.yieldProgress : 0,
    priorRunsNet: typeof raw.priorRunsNet === 'number' ? raw.priorRunsNet : 0,
    totalPayrollPaid: typeof raw.totalPayrollPaid === 'number' ? raw.totalPayrollPaid : 0,
    dailyOverhead: typeof raw.dailyOverhead === 'number' ? raw.dailyOverhead : BASE_DAILY_OVERHEAD,
  };
  recalculateFactoryStats(merged);
  return merged;
}

export function computeShipmentPayout(
  factory: FactoryState,
  contract: CustomerContract,
  shipTier: QualityTier,
): { finalPayout: number; bonusPct: number } {
  let bonusPct = 0;

  if (shipTier >= 2) {
    const craftsmen = factory.employees.filter((e) => e.roleId === 'master_craftsman').length;
    bonusPct += craftsmen * EMPLOYEE_ROLES.master_craftsman.qualityRevenueBonusPct;
  }

  if (
    factory.upgrades.includes('edi_automation') &&
    (contract.channelType === 'bigbox' || contract.channelType === 'luxury')
  ) {
    bonusPct += SHOP_UPGRADES.edi_automation.revenueBonusPct;
  }

  const evt = factory.activeMarketEvent ?? MARKET_EVENTS.steady_market;
  if (evt.bigboxBonusPct && contract.channelType === 'bigbox') {
    bonusPct += evt.bigboxBonusPct;
  }
  if (evt.luxuryBonusPct && contract.channelType === 'luxury') {
    bonusPct += evt.luxuryBonusPct;
  }

  const finalPayout = Math.round(contract.totalPayout * (1 + bonusPct / 100));
  return { finalPayout, bonusPct };
}

export function computeChargebackAmount(factory: FactoryState, basePenalty: number): number {
  const coordinators = factory.employees.filter((e) => e.roleId === 'edi_coordinator').length;
  const reductionPct = Math.min(50, coordinators * EMPLOYEE_ROLES.edi_coordinator.chargebackReductionPct);
  return Math.round(basePenalty * (1 - reductionPct / 100));
}

export function generateContractBoard(day: number, shopCapacity = BASE_DAILY_CAPACITY): CustomerContract[] {
  // Larger plants attract higher-volume orders so growing your crew pays off
  const volumeScale = shopCapacity >= 20 ? 2 : shopCapacity >= 12 ? 1.5 : 1;
  const scaleQty = (min: number, max: number) => Math.max(min, Math.round(randomInt(min, max) * volumeScale));

  const discountQty = scaleQty(3, 7);
  const discountUnit = randomInt(85, 102);

  const bigboxQty = scaleQty(4, 9);
  const bigboxUnit = randomInt(142, 168);

  const luxuryQty = scaleQty(2, 6);
  const luxuryUnit = randomInt(215, 255);

  const rushQty = scaleQty(2, 5);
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
  const starterApprentice = {
    employeeId: makeId('EMP'),
    roleId: 'apprentice' as const,
    name: CREW_NAMES[0],
    hiredOnDay: 1,
  };
  const starterCapacity = EMPLOYEE_ROLES.apprentice.capacityBonus;
  const starterPayroll = EMPLOYEE_ROLES.apprentice.dailySalary;

  return {
    day: 1,
    dailyCapacity: starterCapacity,
    builtToday: 0,
    dailyOverhead: BASE_DAILY_OVERHEAD,
    dailyPayroll: starterPayroll,
    maxActiveContracts: MAX_ACTIVE_CONTRACTS,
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
    availableContracts: generateContractBoard(1, starterCapacity),
    activeContracts: [],
    employees: [starterApprentice],
    upgrades: [],
    activeMarketEvent: MARKET_EVENTS.steady_market,
    yieldProgress: 0,
    contractsCompleted: 0,
    chargebacksCount: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    priorRunsNet: 0,
    totalPayrollPaid: 0,
    events: [
      {
        id: makeId('EVT'),
        day: 1,
        type: 'SHIFT_CLOSED',
        summary: `Factory opened on Day 1 with 1 starter Shop Apprentice (${starterApprentice.name}), 2 sheets of American Particle Board, and a ${BASE_DAILY_OVERHEAD} cr/day building lease.`,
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
  ].slice(0, 16);
}

/**
 * Pure turn-based Cabinet Factory domain reducer.
 * Zero AWS dependencies so every procurement, production, crew, payroll, upgrade,
 * fulfillment, and shift-close rule can be unit-tested directly without DynamoDB mocks.
 */
export function applyFactoryAction(
  currentState: FactoryState,
  currentBalance: number,
  input: FactoryActionInput,
): FactoryActionResult {
  const factory: FactoryState = normalizeFactoryState(structuredClone(currentState));
  const { action } = input;

  if (action === 'order_material') {
    const spec = input.materialId ? MATERIALS[input.materialId] : undefined;
    const qty = Math.floor(Number(input.quantity ?? 0));

    if (!spec) {
      return { ok: false, statusCode: 400, error: 'Unknown material selected.' };
    }
    if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
      return { ok: false, statusCode: 400, error: 'Order quantity must be between 1 and 50 sheets.' };
    }

    const { unitCost, leadTimeDays, discountPct, leadTimeDelta } = getEffectiveMaterialTerms(
      factory,
      spec.id,
    );
    const totalCost = unitCost * qty;
    if (currentBalance < totalCost) {
      return {
        ok: false,
        statusCode: 400,
        error: `Insufficient credits. Need ${totalCost.toLocaleString()} credits (balance: ${currentBalance.toLocaleString()}).`,
      };
    }

    const arrivesOnDay = factory.day + leadTimeDays;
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

    const marketNote =
      discountPct > 0
        ? ` (${discountPct}% domestic mill discount!)`
        : leadTimeDelta > 0
          ? ` (+${leadTimeDelta}d port delay)`
          : '';

    pushFactoryEvent(factory, {
      type: 'PO_CREATED',
      summary: `${poId}: Ordered ${qty}× ${spec.name} from ${spec.vendor} (arrives Day ${arrivesOnDay})${marketNote}.`,
      deltaCredits: -totalCost,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance - totalCost,
      notice: `${poId} placed — arrives on Day ${arrivesOnDay}${marketNote}.`,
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
    if (factory.employees.length === 0) {
      return {
        ok: false,
        statusCode: 400,
        error: 'At least 1 employee is required on staff to build cabinets. Hire crew below to reopen production.',
      };
    }

    const remainingCapacity = factory.dailyCapacity - factory.builtToday;
    if (qty > remainingCapacity) {
      return {
        ok: false,
        statusCode: 400,
        error:
          remainingCapacity <= 0
            ? 'Shop capacity reached for today. Hire crew, upgrade WMS, or click End Day to reset capacity.'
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

    let sheetsSaved = 0;
    if (factory.upgrades.includes('cut_optimizer')) {
      const totalTicks = factory.yieldProgress + qty;
      sheetsSaved = Math.floor(totalTicks / CUT_OPTIMIZER_CYCLE);
      factory.yieldProgress = totalTicks % CUT_OPTIMIZER_CYCLE;
    }

    factory.rawInventory[spec.id] = onHand - qty + sheetsSaved;
    const tKey = tierToKey(spec.tier);
    factory.finishedInventory[tKey] = (factory.finishedInventory[tKey] ?? 0) + qty;
    factory.builtToday += qty;

    const yieldSuffix =
      sheetsSaved > 0
        ? ` (2D Cut Optimizer recovered ${sheetsSaved} offcut sheet${sheetsSaved > 1 ? 's' : ''}!)`
        : '';

    pushFactoryEvent(factory, {
      type: 'PRODUCTION_COMPLETED',
      summary: `Built ${qty}× Tier ${spec.tier} cabinet(s) from ${spec.name}.${yieldSuffix}`,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance,
      notice: `Built ${qty}× Tier ${spec.tier} cabinet(s) on the floor.${yieldSuffix}`,
    };
  }

  if (action === 'hire_employee') {
    const spec = input.roleId ? EMPLOYEE_ROLES[input.roleId] : undefined;
    if (!spec) {
      return { ok: false, statusCode: 400, error: 'Unknown employee role selected.' };
    }

    const currentRoleCount = factory.employees.filter((e) => e.roleId === spec.id).length;
    if (currentRoleCount >= spec.maxCount) {
      return {
        ok: false,
        statusCode: 400,
        error: `Maximum of ${spec.maxCount} ${spec.title}(s) already on staff.`,
      };
    }

    if (currentBalance < spec.hireCost) {
      return {
        ok: false,
        statusCode: 400,
        error: `Need ${spec.hireCost.toLocaleString()} credits to onboard a ${spec.title}.`,
      };
    }

    const usedNames = new Set(factory.employees.map((e) => e.name));
    const pickedName =
      CREW_NAMES.find((n) => !usedNames.has(n)) ?? `Crew #${factory.employees.length + 1}`;
    const employeeId = makeId('EMP');

    factory.employees.push({
      employeeId,
      roleId: spec.id,
      name: pickedName,
      hiredOnDay: factory.day,
    });
    factory.totalExpenses += spec.hireCost;
    recalculateFactoryStats(factory);

    pushFactoryEvent(factory, {
      type: 'EMPLOYEE_HIRED',
      summary: `Hired ${pickedName} (${spec.title}) — +${spec.dailySalary} cr/day payroll.`,
      deltaCredits: -spec.hireCost,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance - spec.hireCost,
      notice: `Hired ${pickedName} as ${spec.title}! Daily payroll is now ${factory.dailyPayroll} cr/day.`,
    };
  }

  if (action === 'fire_employee') {
    const idx = factory.employees.findIndex((e) => e.employeeId === input.employeeId);
    if (idx === -1) {
      return { ok: false, statusCode: 404, error: 'Employee not found on active roster.' };
    }

    const [removed] = factory.employees.splice(idx, 1);
    const spec = EMPLOYEE_ROLES[removed.roleId];
    recalculateFactoryStats(factory);

    pushFactoryEvent(factory, {
      type: 'EMPLOYEE_RELEASED',
      summary: `Released ${removed.name} (${spec.title}) — saved ${spec.dailySalary} cr/day in payroll.`,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance,
      notice: `Released ${removed.name} (${spec.title}). Daily payroll reduced to ${factory.dailyPayroll} cr/day.`,
    };
  }

  if (action === 'buy_upgrade') {
    const spec = input.upgradeId ? SHOP_UPGRADES[input.upgradeId] : undefined;
    if (!spec) {
      return { ok: false, statusCode: 400, error: 'Unknown shop upgrade selected.' };
    }

    if (factory.upgrades.includes(spec.id)) {
      return { ok: false, statusCode: 400, error: `${spec.name} is already installed.` };
    }

    if (currentBalance < spec.cost) {
      return {
        ok: false,
        statusCode: 400,
        error: `Need ${spec.cost.toLocaleString()} credits to install ${spec.name}.`,
      };
    }

    factory.upgrades.push(spec.id);
    factory.totalExpenses += spec.cost;
    recalculateFactoryStats(factory);

    pushFactoryEvent(factory, {
      type: 'UPGRADE_INSTALLED',
      summary: `Installed ${spec.name} across the plant!`,
      deltaCredits: -spec.cost,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance - spec.cost,
      notice: `Installed ${spec.name}! Your shop upgrades are active immediately.`,
    };
  }

  if (action === 'accept_contract') {
    if (factory.activeContracts.length >= factory.maxActiveContracts) {
      return {
        ok: false,
        statusCode: 400,
        error: `You can hold up to ${factory.maxActiveContracts} active contracts (hire an EDI Coordinator or install EDI Automation for more slots).`,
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

    const { finalPayout, bonusPct } = computeShipmentPayout(factory, contract, chosenTier);

    factory.finishedInventory[tKey] = availableFinished - contract.quantity;
    factory.activeContracts.splice(idx, 1);
    factory.contractsCompleted += 1;
    factory.totalRevenue += finalPayout;

    const bonusLabel = bonusPct > 0 ? ` (+${bonusPct}% crew/EDI bonus!)` : '';

    pushFactoryEvent(factory, {
      type: 'ORDER_SHIPPED',
      summary: `Shipped ${contract.contractId} (${contract.quantity}× Tier ${chosenTier}) to ${contract.customerName} — ASN & 810 invoiced!${bonusLabel}`,
      deltaCredits: finalPayout,
    });

    return {
      ok: true,
      factory,
      newBalance: currentBalance + finalPayout,
      notice: `Shipped ${contract.contractId}! Earned +${finalPayout.toLocaleString()} credits${bonusLabel}.`,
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

    const totalDailyCost = factory.dailyOverhead + factory.dailyPayroll;
    const paidOperating = Math.min(newBalance, totalDailyCost);
    const overheadPaid = Math.min(paidOperating, factory.dailyOverhead);
    const payrollPaid = Math.max(0, paidOperating - overheadPaid);
    const shortfall = totalDailyCost - paidOperating;

    newBalance -= paidOperating;
    factory.totalExpenses += paidOperating;
    factory.totalPayrollPaid += payrollPaid;

    if (shortfall > 0 && factory.dailyPayroll > 0) {
      pushFactoryEvent(factory, {
        type: 'PAYROLL_SHORTFALL',
        summary: `Cash shortfall of ${shortfall} cr on Day ${factory.day} payroll! Ship orders, hit Blackjack, or wait for the 10-min refill.`,
      });
      notes.push(`Payroll shortfall (${shortfall} cr)`);
    }

    const remainingContracts = [];
    for (const c of factory.activeContracts) {
      if (c.dueOnDay && factory.day > c.dueOnDay) {
        const adjustedPenalty = computeChargebackAmount(factory, c.chargebackPenalty);
        const penalty = Math.min(newBalance, adjustedPenalty);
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
    factory.availableContracts = generateContractBoard(factory.day, factory.dailyCapacity);

    const nextMarket = rollDailyMarketEvent();
    factory.activeMarketEvent = nextMarket;
    if (nextMarket.id !== 'steady_market') {
      pushFactoryEvent(factory, {
        type: 'MARKET_EVENT',
        summary: `${nextMarket.title}: ${nextMarket.description}`,
      });
      notes.push(nextMarket.title);
    }

    const payrollPart = factory.dailyPayroll > 0 ? ` + payroll -${payrollPaid} cr` : '';
    pushFactoryEvent(factory, {
      type: 'SHIFT_CLOSED',
      summary: `Day ${factory.day} shift started. Building lease -${overheadPaid} cr${payrollPart}; capacity reset to ${factory.dailyCapacity}.`,
      deltaCredits: paidOperating > 0 ? -paidOperating : undefined,
    });

    const burnLabel =
      factory.dailyPayroll > 0
        ? `burn -${paidOperating} cr (${overheadPaid} lease + ${payrollPaid} payroll)`
        : `building lease -${overheadPaid} cr`;

    const notice =
      notes.length > 0
        ? `Day ${factory.day}: ${notes.join(' · ')} (${burnLabel}).`
        : `Day ${factory.day} started — ${burnLabel}, fresh contracts posted.`;

    return {
      ok: true,
      factory,
      newBalance,
      notice,
    };
  }

  if (action === 'reset_factory') {
    const confirmText = String(input.confirmation ?? '').trim().toLowerCase();
    if (confirmText !== 'reset') {
      return {
        ok: false,
        statusCode: 400,
        error: 'Type "reset" to confirm resetting your Cabinet Factory back to Day 1.',
      };
    }

    const fresh = createInitialFactoryState();
    const currentRunNet = factory.totalRevenue - factory.totalExpenses;
    fresh.priorRunsNet = (factory.priorRunsNet ?? 0) + currentRunNet;
    return {
      ok: true,
      factory: fresh,
      newBalance: currentBalance,
      notice: 'Cabinet Factory reset to Day 1 with 1 starter Shop Apprentice. Your shared credit balance was preserved.',
    };
  }

  return { ok: false, statusCode: 400, error: `Unknown factory action: ${String(action)}` };
}
