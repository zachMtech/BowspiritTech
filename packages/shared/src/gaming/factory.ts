export type MaterialId = 'american_particle_board' | 'vietnamese_plywood' | 'american_plywood';
export type QualityTier = 1 | 2 | 3;

export type EmployeeRoleId =
  | 'apprentice'
  | 'cnc_operator'
  | 'edi_coordinator'
  | 'master_craftsman';

export type UpgradeId = 'cut_optimizer' | 'wms_scanners' | 'edi_automation';

export type MarketEventId =
  | 'steady_market'
  | 'port_congestion'
  | 'domestic_lumber_sale'
  | 'bigbox_rush_bonus'
  | 'luxury_showroom_boom';

export interface MarketEvent {
  id: MarketEventId;
  title: string;
  severity: 'info' | 'opportunity' | 'warning';
  description: string;
  /** Applied dynamically to Vietnamese Plywood orders on this day */
  importLeadTimeDelta?: number;
  /** Discount percentage on domestic American materials on this day */
  domesticDiscountPct?: number;
  /** Payout bonus percentage on Big-Box shipments on this day */
  bigboxBonusPct?: number;
  /** Payout bonus percentage on Luxury Showroom shipments on this day */
  luxuryBonusPct?: number;
}

export interface FactoryLeaderboardEntry {
  displayName: string;
  netProfit: number;
  contractsCompleted: number;
  day: number;
  crewCount: number;
}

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

export interface EmployeeRoleSpec {
  id: EmployeeRoleId;
  title: string;
  hireCost: number;
  dailySalary: number;
  capacityBonus: number;
  contractSlotBonus: number;
  chargebackReductionPct: number;
  qualityRevenueBonusPct: number;
  maxCount: number;
  description: string;
}

export interface HiredEmployee {
  employeeId: string;
  roleId: EmployeeRoleId;
  name: string;
  hiredOnDay: number;
}

export interface ShopUpgradeSpec {
  id: UpgradeId;
  name: string;
  cost: number;
  capacityBonus: number;
  contractSlotBonus: number;
  revenueBonusPct: number;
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
    | 'EMPLOYEE_HIRED'
    | 'EMPLOYEE_RELEASED'
    | 'UPGRADE_INSTALLED'
    | 'PAYROLL_SHORTFALL'
    | 'MARKET_EVENT'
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
  dailyPayroll: number;
  maxActiveContracts: number;
  rawInventory: Record<MaterialId, number>;
  finishedInventory: Record<'tier1' | 'tier2' | 'tier3', number>;
  openPOs: PurchaseOrder[];
  availableContracts: CustomerContract[];
  activeContracts: CustomerContract[];
  employees: HiredEmployee[];
  upgrades: UpgradeId[];
  activeMarketEvent: MarketEvent;
  yieldProgress: number;
  contractsCompleted: number;
  chargebacksCount: number;
  totalRevenue: number;
  totalExpenses: number;
  totalPayrollPaid: number;
  events: FactoryEvent[];
}

export interface FactoryApiResponse {
  balance: number;
  peakBalance: number;
  outOfCredits: boolean;
  lastRefillAt: string | null;
  materials: MaterialSpec[];
  employeeRoles: EmployeeRoleSpec[];
  shopUpgrades: ShopUpgradeSpec[];
  factory: FactoryState;
  notice: string | null;
  error?: string;
}

export interface FactoryLeaderboardResponse {
  leaderboard: FactoryLeaderboardEntry[];
}
