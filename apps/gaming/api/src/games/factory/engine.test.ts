import type { FactoryState } from '@bowspirit/shared/gaming';
import { describe, expect, it } from 'vitest';
import {
  applyFactoryAction,
  BASE_DAILY_CAPACITY,
  BASE_DAILY_OVERHEAD,
  createInitialFactoryState,
  EMPLOYEE_ROLES,
  MATERIALS,
  MAX_ACTIVE_CONTRACTS,
  normalizeFactoryState,
  SHOP_UPGRADES,
} from './engine.js';

describe('Cabinet Factory engine', () => {
  it('initializes Day 1 with 2 starter American Particle Board sheets and 4 contracts', () => {
    const state = createInitialFactoryState();
    expect(state.day).toBe(1);
    expect(state.rawInventory.american_particle_board).toBe(2);
    expect(state.rawInventory.vietnamese_plywood).toBe(0);
    expect(state.rawInventory.american_plywood).toBe(0);
    expect(state.availableContracts).toHaveLength(4);
    expect(state.dailyCapacity).toBe(BASE_DAILY_CAPACITY);
    expect(state.dailyOverhead).toBe(BASE_DAILY_OVERHEAD);
    expect(state.dailyPayroll).toBe(0);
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

  describe('build_cabinets', () => {
    it('consumes raw sheets, increments finished tier inventory, and enforces daily shop capacity', () => {
      const state = createInitialFactoryState();
      state.rawInventory.american_plywood = 10;

      const buildRes = applyFactoryAction(state, 500, {
        action: 'build_cabinets',
        materialId: 'american_plywood',
        quantity: BASE_DAILY_CAPACITY,
      });
      expect(buildRes.ok).toBe(true);
      if (!buildRes.ok) return;

      expect(buildRes.factory.rawInventory.american_plywood).toBe(10 - BASE_DAILY_CAPACITY);
      expect(buildRes.factory.finishedInventory.tier3).toBe(BASE_DAILY_CAPACITY);
      expect(buildRes.factory.builtToday).toBe(BASE_DAILY_CAPACITY);

      const overCapacity = applyFactoryAction(buildRes.factory, 500, {
        action: 'build_cabinets',
        materialId: 'american_plywood',
        quantity: 1,
      });
      expect(overCapacity.ok).toBe(false);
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

  describe('Part 2: Employees, Payroll & CapEx Upgrades', () => {
    it('hires and fires crew, adjusting daily capacity and daily payroll accurately', () => {
      const initial = createInitialFactoryState();

      const hired = applyFactoryAction(initial, 1000, {
        action: 'hire_employee',
        roleId: 'cnc_operator',
      });
      expect(hired.ok).toBe(true);
      if (!hired.ok) return;

      expect(hired.newBalance).toBe(1000 - EMPLOYEE_ROLES.cnc_operator.hireCost);
      expect(hired.factory.employees).toHaveLength(1);
      expect(hired.factory.dailyCapacity).toBe(
        BASE_DAILY_CAPACITY + EMPLOYEE_ROLES.cnc_operator.capacityBonus,
      );
      expect(hired.factory.dailyPayroll).toBe(EMPLOYEE_ROLES.cnc_operator.dailySalary);

      // Advance shift: deducts overhead + payroll
      const day2 = applyFactoryAction(hired.factory, hired.newBalance, { action: 'next_day' });
      expect(day2.ok).toBe(true);
      if (!day2.ok) return;
      expect(day2.newBalance).toBe(
        hired.newBalance - BASE_DAILY_OVERHEAD - EMPLOYEE_ROLES.cnc_operator.dailySalary,
      );
      expect(day2.factory.totalPayrollPaid).toBe(EMPLOYEE_ROLES.cnc_operator.dailySalary);

      // Fire employee: payroll drops back to 0 and capacity returns to base
      const fired = applyFactoryAction(day2.factory, day2.newBalance, {
        action: 'fire_employee',
        employeeId: day2.factory.employees[0].employeeId,
      });
      expect(fired.ok).toBe(true);
      if (!fired.ok) return;
      expect(fired.factory.employees).toHaveLength(0);
      expect(fired.factory.dailyPayroll).toBe(0);
      expect(fired.factory.dailyCapacity).toBe(BASE_DAILY_CAPACITY);
    });

    it('logs PAYROLL_SHORTFALL without dropping below 0 when cash cannot cover payroll', () => {
      const state = createInitialFactoryState();
      const hired = applyFactoryAction(state, 500, {
        action: 'hire_employee',
        roleId: 'master_craftsman',
      });
      expect(hired.ok).toBe(true);
      if (!hired.ok) return;

      // Balance left is 80, but overhead (25) + payroll (110) = 135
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

      // 200 * 0.75 = 150 chargeback + 25 overhead + 85 payroll = 260 total deducted
      expect(next.newBalance).toBe(1000 - 25 - 85 - 150);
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
      expect(hydrated.employees).toEqual([]);
      expect(hydrated.upgrades).toEqual([]);
      expect(hydrated.dailyPayroll).toBe(0);
      expect(hydrated.maxActiveContracts).toBe(MAX_ACTIVE_CONTRACTS);
      expect(hydrated.totalPayrollPaid).toBe(0);
      expect(hydrated.yieldProgress).toBe(0);
    });
  });
});
