import { describe, expect, it } from 'vitest';
import {
  applyFactoryAction,
  BASE_DAILY_CAPACITY,
  BASE_DAILY_OVERHEAD,
  createInitialFactoryState,
  MATERIALS,
  MAX_ACTIVE_CONTRACTS,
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

      // Advance to Day 2 and Day 3: still in transit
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

      // Advance to Day 4: PO arrives at receiving dock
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
        quantity: 30,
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

      // Reject lower quality tier
      const badShip = applyFactoryAction(accepted.factory, 1000, {
        action: 'ship_contract',
        contractId: bigbox.contractId,
        shipTier: 1,
      });
      expect(badShip.ok).toBe(false);

      // Accept higher quality tier substitution and pay contract total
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

      // Overhead takes 25 (leaving 55), chargeback takes remaining 55 -> floor at 0
      expect(res.newBalance).toBe(0);
      expect(res.factory.chargebacksCount).toBe(1);
      expect(res.factory.activeContracts).toHaveLength(0);
    });
  });
});
