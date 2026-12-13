import type { FactoryState } from '@bowspirit/shared/gaming';
import { describe, expect, it } from 'vitest';
import {
  applyFactoryAction,
  BASE_DAILY_OVERHEAD,
  createInitialFactoryState,
  EMPLOYEE_ROLES,
  getEffectiveMaterialTerms,
  MARKET_EVENTS,
  MATERIALS,
  MAX_ACTIVE_CONTRACTS,
  normalizeFactoryState,
  SHOP_UPGRADES,
} from './engine.js';

const STARTER_CAPACITY = EMPLOYEE_ROLES.apprentice.capacityBonus;
const STARTER_PAYROLL = EMPLOYEE_ROLES.apprentice.dailySalary;

describe('Cabinet Factory engine', () => {
  it('initializes Day 1 with 1 starter Shop Apprentice, 2 starter sheets, 25 cr/day lease, and 4 contracts', () => {
    const state = createInitialFactoryState();
    expect(state.day).toBe(1);
    expect(state.employees).toHaveLength(1);
    expect(state.employees[0].roleId).toBe('apprentice');
    expect(state.rawInventory.american_particle_board).toBe(2);
    expect(state.rawInventory.vietnamese_plywood).toBe(0);
    expect(state.rawInventory.american_plywood).toBe(0);
    expect(state.availableContracts).toHaveLength(4);
    expect(state.dailyCapacity).toBe(STARTER_CAPACITY);
    expect(state.dailyOverhead).toBe(BASE_DAILY_OVERHEAD);
    expect(state.dailyPayroll).toBe(STARTER_PAYROLL);
    expect(state.maxActiveContracts).toBe(MAX_ACTIVE_CONTRACTS);
  });

  describe('order_material & lead-time receiving', () => {
    it('deducts exact cost and delivers Vietnamese Plywood after its 3-day lead time', () => {
      let state = createInitialFactoryState();
      let balance = 1000;

      const orderRes = applyFactoryAction(state, balance, {
        action: 'order_material',
        materialId: 'vietnamese_plywood',
        quantity: 4,
      });
      expect(orderRes.ok).toBe(true);
      if (!orderRes.ok) return;

      const expectedCost = MATERIALS.vietnamese_plywood.unitCost * 4;
      expect(orderRes.newBalance).toBe(balance - expectedCost);
      expect(orderRes.factory.openPOs).toHaveLength(1);
      expect(orderRes.factory.openPOs[0].arrivesOnDay).toBe(1 + 3);

      state = orderRes.factory;
      balance = orderRes.newBalance;

      for (const expectedDay of [2, 3]) {
        const next = applyFactoryAction(state, balance, { action: 'next_day' });
        expect(next.ok).toBe(true);
        if (!next.ok) return;
        state = next.factory;
        balance = next.newBalance;
        expect(state.day).toBe(expectedDay);
        expect(state.rawInventory.vietnamese_plywood).toBe(0);
        expect(state.openPOs).toHaveLength(1);
      }

      const day4 = applyFactoryAction(state, balance, { action: 'next_day' });
      expect(day4.ok).toBe(true);
      if (!day4.ok) return;
      expect(day4.factory.day).toBe(4);
      expect(day4.factory.rawInventory.vietnamese_plywood).toBe(4);
      expect(day4.factory.openPOs).toHaveLength(0);
    });

    it('rejects orders when balance is insufficient or quantity is out of bounds', () => {
      const state = createInitialFactoryState();

      const tooExpensive = applyFactoryAction(state, 100, {
        action: 'order_material',
        materialId: 'american_plywood',
        quantity: 2,
      });
      expect(tooExpensive.ok).toBe(false);
      if (!tooExpensive.ok) expect(tooExpensive.statusCode).toBe(400);

      const tooLarge = applyFactoryAction(state, 50000, {
        action: 'order_material',
        materialId: 'american_particle_board',
        quantity: 60,
      });
      expect(tooLarge.ok).toBe(false);
    });
  });

  describe('build_cabinets & employee requirement', () => {
    it('consumes raw sheets, increments finished tier inventory, and enforces daily shop capacity', () => {
      const state = createInitialFactoryState();
      state.rawInventory.american_plywood = 10;

      const buildRes = applyFactoryAction(state, 500, {
        action: 'build_cabinets',
        materialId: 'american_plywood',
        quantity: STARTER_CAPACITY,
      });
      expect(buildRes.ok).toBe(true);
      if (!buildRes.ok) return;

      expect(buildRes.factory.rawInventory.american_plywood).toBe(10 - STARTER_CAPACITY);
      expect(buildRes.factory.finishedInventory.tier3).toBe(STARTER_CAPACITY);
      expect(buildRes.factory.builtToday).toBe(STARTER_CAPACITY);

      const overCapacity = applyFactoryAction(buildRes.factory, 500, {
        action: 'build_cabinets',
        materialId: 'american_plywood',
        quantity: 1,
      });
      expect(overCapacity.ok).toBe(false);
    });

    it('blocks building cabinets when 0 employees are on staff (even with WMS Scanners installed)', () => {
      let state = createInitialFactoryState();
      state.rawInventory.american_particle_board = 5;

      const upgraded = applyFactoryAction(state, 1000, {
        action: 'buy_upgrade',
        upgradeId: 'wms_scanners',
      });
      expect(upgraded.ok).toBe(true);
      if (!upgraded.ok) return;
      state = upgraded.factory;
      expect(state.dailyCapacity).toBe(STARTER_CAPACITY + SHOP_UPGRADES.wms_scanners.capacityBonus);

      // Release starter apprentice -> 0 crew -> 0 capacity
      const fired = applyFactoryAction(state, 400, {
        action: 'fire_employee',
        employeeId: state.employees[0].employeeId,
      });
      expect(fired.ok).toBe(true);
      if (!fired.ok) return;
      expect(fired.factory.employees).toHaveLength(0);
      expect(fired.factory.dailyCapacity).toBe(0);

      const buildAttempt = applyFactoryAction(fired.factory, 400, {
        action: 'build_cabinets',
        materialId: 'american_particle_board',
        quantity: 1,
      });
      expect(buildAttempt.ok).toBe(false);
      if (!buildAttempt.ok) {
        expect(buildAttempt.error).toContain('At least 1 employee is required');
      }
    });
  });

  describe('contracts, tier substitution, and SLA chargebacks', () => {
    it('allows fulfilling a Tier 2 contract with Tier 3 cabinets, but rejects Tier 1', () => {
      const state = createInitialFactoryState();
      const bigbox = state.availableContracts.find((c) => c.minTier === 2)!;

      const accepted = applyFactoryAction(state, 1000, {
        action: 'accept_contract',
        contractId: bigbox.contractId,
      });
      expect(accepted.ok).toBe(true);
      if (!accepted.ok) return;

      accepted.factory.finishedInventory.tier1 = 10;
      accepted.factory.finishedInventory.tier3 = bigbox.quantity;

      const badShip = applyFactoryAction(accepted.factory, 1000, {
        action: 'ship_contract',
        contractId: bigbox.contractId,
        shipTier: 1,
      });
      expect(badShip.ok).toBe(false);

      const goodShip = applyFactoryAction(accepted.factory, 1000, {
        action: 'ship_contract',
        contractId: bigbox.contractId,
        shipTier: 3,
      });
      expect(goodShip.ok).toBe(true);
      if (!goodShip.ok) return;

      expect(goodShip.newBalance).toBe(1000 + bigbox.totalPayout);
      expect(goodShip.factory.finishedInventory.tier3).toBe(0);
      expect(goodShip.factory.contractsCompleted).toBe(1);
      expect(goodShip.factory.activeContracts).toHaveLength(0);
    });

    it('enforces the maximum active contracts cap', () => {
      let state = createInitialFactoryState();
      for (let i = 0; i < MAX_ACTIVE_CONTRACTS; i++) {
        const res = applyFactoryAction(state, 1000, {
          action: 'accept_contract',
          contractId: state.availableContracts[0].contractId,
        });
        expect(res.ok).toBe(true);
        if (res.ok) state = res.factory;
      }

      const fourth = applyFactoryAction(state, 1000, {
        action: 'accept_contract',
        contractId: state.availableContracts[0].contractId,
      });
      expect(fourth.ok).toBe(false);
    });

    it('applies SLA chargeback when a contract expires overdue and never drives balance below 0', () => {
      const state = createInitialFactoryState();
      const contract = state.availableContracts[0];
      state.activeContracts.push({
        ...contract,
        acceptedOnDay: 1,
        dueOnDay: 1,
        chargebackPenalty: 150,
      });

      const res = applyFactoryAction(state, 80, { action: 'next_day' });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      expect(res.newBalance).toBe(0);
      expect(res.factory.chargebacksCount).toBe(1);
      expect(res.factory.activeContracts).toHaveLength(0);
    });
  });

  describe('Part 2: Employees, Payroll, Building Lease & CapEx Upgrades', () => {
    it('hires and fires crew, adjusting daily capacity and daily payroll accurately', () => {
      const initial = createInitialFactoryState();

      const hired = applyFactoryAction(initial, 1000, {
        action: 'hire_employee',
        roleId: 'cnc_operator',
      });
      expect(hired.ok).toBe(true);
      if (!hired.ok) return;

      expect(hired.newBalance).toBe(1000 - EMPLOYEE_ROLES.cnc_operator.hireCost);
      expect(hired.factory.employees).toHaveLength(2);
      expect(hired.factory.dailyCapacity).toBe(
        STARTER_CAPACITY + EMPLOYEE_ROLES.cnc_operator.capacityBonus,
      );
      expect(hired.factory.dailyPayroll).toBe(
        STARTER_PAYROLL + EMPLOYEE_ROLES.cnc_operator.dailySalary,
      );

      // Advance shift: deducts 25 cr building lease + combined payroll
      const day2 = applyFactoryAction(hired.factory, hired.newBalance, { action: 'next_day' });
      expect(day2.ok).toBe(true);
      if (!day2.ok) return;
      const expectedPayroll = STARTER_PAYROLL + EMPLOYEE_ROLES.cnc_operator.dailySalary;
      expect(day2.newBalance).toBe(hired.newBalance - BASE_DAILY_OVERHEAD - expectedPayroll);
      expect(day2.factory.totalPayrollPaid).toBe(expectedPayroll);

      // Fire CNC operator: returns to starter apprentice payroll & capacity
      const cncEmp = day2.factory.employees.find((e) => e.roleId === 'cnc_operator')!;
      const fired = applyFactoryAction(day2.factory, day2.newBalance, {
        action: 'fire_employee',
        employeeId: cncEmp.employeeId,
      });
      expect(fired.ok).toBe(true);
      if (!fired.ok) return;
      expect(fired.factory.employees).toHaveLength(1);
      expect(fired.factory.dailyPayroll).toBe(STARTER_PAYROLL);
      expect(fired.factory.dailyCapacity).toBe(STARTER_CAPACITY);
    });

    it('logs PAYROLL_SHORTFALL without dropping below 0 when cash cannot cover lease + payroll', () => {
      const state = createInitialFactoryState();
      const hired = applyFactoryAction(state, 500, {
        action: 'hire_employee',
        roleId: 'master_craftsman',
      });
      expect(hired.ok).toBe(true);
      if (!hired.ok) return;

      const next = applyFactoryAction(hired.factory, 50, { action: 'next_day' });
      expect(next.ok).toBe(true);
      if (!next.ok) return;
      expect(next.newBalance).toBe(0);
      expect(next.factory.events.some((e) => e.type === 'PAYROLL_SHORTFALL')).toBe(true);
    });

    it('EDI Coordinator adds active contract slot and reduces SLA chargebacks by 25%', () => {
      const state = createInitialFactoryState();
      const hired = applyFactoryAction(state, 1000, {
        action: 'hire_employee',
        roleId: 'edi_coordinator',
      });
      expect(hired.ok).toBe(true);
      if (!hired.ok) return;
      expect(hired.factory.maxActiveContracts).toBe(MAX_ACTIVE_CONTRACTS + 1);

      const overdue = {
        ...hired.factory.availableContracts[0],
        acceptedOnDay: 1,
        dueOnDay: 1,
        chargebackPenalty: 200,
      };
      hired.factory.activeContracts.push(overdue);

      const next = applyFactoryAction(hired.factory, 1000, { action: 'next_day' });
      expect(next.ok).toBe(true);
      if (!next.ok) return;

      // 25 lease + 35 apprentice + 85 edi_coordinator + 150 (200 * 0.75) chargeback = 295
      expect(next.newBalance).toBe(1000 - 25 - 35 - 85 - 150);
    });

    it('In-House 2D Cut Optimizer recovers 1 raw sheet every 4 cabinets built', () => {
      const state = createInitialFactoryState();
      state.rawInventory.american_plywood = 6;

      const upgraded = applyFactoryAction(state, 1000, {
        action: 'buy_upgrade',
        upgradeId: 'cut_optimizer',
      });
      expect(upgraded.ok).toBe(true);
      if (!upgraded.ok) return;
      expect(upgraded.newBalance).toBe(1000 - SHOP_UPGRADES.cut_optimizer.cost);

      // Build 3 cabinets -> 3 consumed, 0 saved yet, progress = 3
      const build3 = applyFactoryAction(upgraded.factory, upgraded.newBalance, {
        action: 'build_cabinets',
        materialId: 'american_plywood',
        quantity: 3,
      });
      expect(build3.ok).toBe(true);
      if (!build3.ok) return;
      expect(build3.factory.rawInventory.american_plywood).toBe(3);
      expect(build3.factory.yieldProgress).toBe(3);

      // Build 1 more (4th total) -> recovers 1 sheet, net raw stays 3!
      const build1 = applyFactoryAction(build3.factory, build3.newBalance, {
        action: 'build_cabinets',
        materialId: 'american_plywood',
        quantity: 1,
      });
      expect(build1.ok).toBe(true);
      if (!build1.ok) return;
      expect(build1.factory.rawInventory.american_plywood).toBe(3);
      expect(build1.factory.finishedInventory.tier3).toBe(4);
      expect(build1.factory.yieldProgress).toBe(0);
    });

    it('stacks Master Craftsman (+10%) and EDI Automation (+15%) bonuses on Big-Box Tier 2 shipments', () => {
      let state = createInitialFactoryState();
      let balance = 2000;

      const hire = applyFactoryAction(state, balance, {
        action: 'hire_employee',
        roleId: 'master_craftsman',
      });
      expect(hire.ok).toBe(true);
      if (!hire.ok) return;
      state = hire.factory;
      balance = hire.newBalance;

      const upgrade = applyFactoryAction(state, balance, {
        action: 'buy_upgrade',
        upgradeId: 'edi_automation',
      });
      expect(upgrade.ok).toBe(true);
      if (!upgrade.ok) return;
      state = upgrade.factory;
      balance = upgrade.newBalance;

      const bigbox = state.availableContracts.find((c) => c.channelType === 'bigbox')!;
      const accepted = applyFactoryAction(state, balance, {
        action: 'accept_contract',
        contractId: bigbox.contractId,
      });
      expect(accepted.ok).toBe(true);
      if (!accepted.ok) return;
      accepted.factory.finishedInventory.tier2 = bigbox.quantity;

      const shipped = applyFactoryAction(accepted.factory, balance, {
        action: 'ship_contract',
        contractId: bigbox.contractId,
        shipTier: 2,
      });
      expect(shipped.ok).toBe(true);
      if (!shipped.ok) return;

      const expectedBonusPayout = Math.round(bigbox.totalPayout * 1.25);
      expect(shipped.newBalance).toBe(balance + expectedBonusPayout);
    });

    it('resets the factory back to Day 1 only when "reset" is confirmed, preserving shared balance and priorRunsNet', () => {
      const state = createInitialFactoryState();
      state.day = 9;
      state.contractsCompleted = 14;
      state.totalRevenue = 400;
      state.totalExpenses = 1810;
      state.upgrades = ['cut_optimizer', 'wms_scanners'];

      const rejected = applyFactoryAction(state, 2450, {
        action: 'reset_factory',
        confirmation: 'nope',
      });
      expect(rejected.ok).toBe(false);

      const confirmed = applyFactoryAction(state, 2450, {
        action: 'reset_factory',
        confirmation: '  RESET ',
      });
      expect(confirmed.ok).toBe(true);
      if (!confirmed.ok) return;

      expect(confirmed.newBalance).toBe(2450);
      expect(confirmed.factory.day).toBe(1);
      expect(confirmed.factory.contractsCompleted).toBe(0);
      expect(confirmed.factory.totalRevenue).toBe(0);
      expect(confirmed.factory.totalExpenses).toBe(0);
      expect(confirmed.factory.priorRunsNet).toBe(-1410);
      expect(confirmed.factory.upgrades).toEqual([]);
      expect(confirmed.factory.employees).toHaveLength(1);
      expect(confirmed.factory.employees[0].roleId).toBe('apprentice');
    });

    it('migrates legacy Part 1 DynamoDB states safely via normalizeFactoryState', () => {
      const legacy = {
        day: 4,
        dailyCapacity: 6,
        builtToday: 2,
        dailyOverhead: 25,
        rawInventory: { american_particle_board: 5, vietnamese_plywood: 1, american_plywood: 0 },
        finishedInventory: { tier1: 2, tier2: 0, tier3: 0 },
        openPOs: [],
        availableContracts: [],
        activeContracts: [],
        contractsCompleted: 3,
        chargebacksCount: 0,
        totalRevenue: 900,
        totalExpenses: 400,
        events: [],
      } as Partial<FactoryState>;

      const hydrated = normalizeFactoryState(legacy);
      expect(hydrated.day).toBe(4);
      expect(hydrated.employees).toHaveLength(1);
      expect(hydrated.employees[0].roleId).toBe('apprentice');
      expect(hydrated.upgrades).toEqual([]);
      expect(hydrated.dailyPayroll).toBe(STARTER_PAYROLL);
      expect(hydrated.dailyCapacity).toBe(STARTER_CAPACITY);
      expect(hydrated.maxActiveContracts).toBe(MAX_ACTIVE_CONTRACTS);
      expect(hydrated.activeMarketEvent.id).toBe('steady_market');
    });
  });

  describe('Part 3: Daily Market & Supply-Chain Events', () => {
    it('applies 20% discount to domestic materials during Domestic Mill Surplus without discounting imports', () => {
      const state = createInitialFactoryState();
      state.activeMarketEvent = MARKET_EVENTS.domestic_lumber_sale;

      const particleTerms = getEffectiveMaterialTerms(state, 'american_particle_board');
      expect(particleTerms.unitCost).toBe(Math.round(MATERIALS.american_particle_board.unitCost * 0.8));
      expect(particleTerms.discountPct).toBe(20);

      const plyTerms = getEffectiveMaterialTerms(state, 'american_plywood');
      expect(plyTerms.unitCost).toBe(Math.round(MATERIALS.american_plywood.unitCost * 0.8));

      const importTerms = getEffectiveMaterialTerms(state, 'vietnamese_plywood');
      expect(importTerms.unitCost).toBe(MATERIALS.vietnamese_plywood.unitCost);
      expect(importTerms.discountPct).toBe(0);

      const orderRes = applyFactoryAction(state, 1000, {
        action: 'order_material',
        materialId: 'american_plywood',
        quantity: 2,
      });
      expect(orderRes.ok).toBe(true);
      if (!orderRes.ok) return;
      expect(orderRes.newBalance).toBe(1000 - plyTerms.unitCost * 2);
    });

    it('adds +2 days lead time to Vietnamese Plywood during Port Congestion', () => {
      const state = createInitialFactoryState();
      state.activeMarketEvent = MARKET_EVENTS.port_congestion;

      const orderRes = applyFactoryAction(state, 1000, {
        action: 'order_material',
        materialId: 'vietnamese_plywood',
        quantity: 2,
      });
      expect(orderRes.ok).toBe(true);
      if (!orderRes.ok) return;
      // Normal 3d lead + 2d port delay = Day 1 + 5 = Day 6
      expect(orderRes.factory.openPOs[0].arrivesOnDay).toBe(6);
    });

    it('applies +25% bonus payout on Luxury Showroom orders during Custom Showroom Surge', () => {
      const state = createInitialFactoryState();
      state.activeMarketEvent = MARKET_EVENTS.luxury_showroom_boom;

      const luxury = state.availableContracts.find((c) => c.channelType === 'luxury')!;
      const accepted = applyFactoryAction(state, 1000, {
        action: 'accept_contract',
        contractId: luxury.contractId,
      });
      expect(accepted.ok).toBe(true);
      if (!accepted.ok) return;

      accepted.factory.finishedInventory.tier3 = luxury.quantity;
      const shipped = applyFactoryAction(accepted.factory, 1000, {
        action: 'ship_contract',
        contractId: luxury.contractId,
        shipTier: 3,
      });
      expect(shipped.ok).toBe(true);
      if (!shipped.ok) return;
      expect(shipped.newBalance).toBe(1000 + Math.round(luxury.totalPayout * 1.25));
    });
  });
});
