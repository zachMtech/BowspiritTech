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

export interface FactoryApiResponse {
  balance: number;
  peakBalance: number;
  outOfCredits: boolean;
  lastRefillAt: string | null;
  materials: MaterialSpec[];
  factory: FactoryState;
  notice: string | null;
  error?: string;
}
