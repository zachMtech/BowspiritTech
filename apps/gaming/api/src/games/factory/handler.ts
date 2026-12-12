import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type {
  FactoryApiResponse,
  FactoryState,
  MaterialId,
  QualityTier,
} from '@bowspirit/shared/gaming';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getJwtIdentity, getRouteKey, jsonResponse } from '../../shared/http.js';
import {
  ddb,
  getOrCreateWallet,
  getWalletTableName,
  settleWalletDelta,
  type SharedWalletRecord,
} from '../../shared/wallet.js';
import {
  createInitialFactoryState,
  generateContractBoard,
  MATERIAL_LIST,
  MATERIALS,
  MAX_ACTIVE_CONTRACTS,
  pushFactoryEvent,
  tierToKey,
} from './engine.js';

function formatResponse(
  record: SharedWalletRecord,
  factory: FactoryState,
  notice?: string,
): FactoryApiResponse {
  return {
    balance: record.balance,
    peakBalance: record.peakBalance,
    outOfCredits: record.balance <= 0,
    lastRefillAt: record.lastRefillAt ?? null,
    materials: MATERIAL_LIST,
    factory,
    notice: notice ?? null,
  };
}

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  const tableName = getWalletTableName();
  if (!tableName) {
    return jsonResponse(500, { error: 'TABLE_NAME not configured' });
  }

  const identity = getJwtIdentity(event);
  if (!identity.userId) {
    return jsonResponse(401, { error: 'Unauthorized' });
  }

  const routeKey = getRouteKey(event);

  try {
    const wallet = await getOrCreateWallet(identity);
    let factory = wallet.factory;

    if (!factory) {
      factory = createInitialFactoryState();
      await ddb.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { userId: identity.userId },
          UpdateExpression: 'SET factory = :f',
          ExpressionAttributeValues: { ':f': factory },
        }),
      );
    }

    if (routeKey === 'GET /factory/state') {
      return jsonResponse(200, formatResponse(wallet, factory));
    }

    if (routeKey === 'POST /factory/action') {
      const body = event.body
        ? (JSON.parse(event.body) as {
            action?: string;
            materialId?: MaterialId;
            quantity?: number;
            contractId?: string;
            shipTier?: QualityTier;
          })
        : {};

      const action = body.action;

      if (action === 'order_material') {
        const spec = body.materialId ? MATERIALS[body.materialId] : undefined;
        const qty = Math.floor(Number(body.quantity ?? 0));

        if (!spec) return jsonResponse(400, { error: 'Unknown material selected.' });
        if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
          return jsonResponse(400, { error: 'Order quantity must be between 1 and 25 sheets.' });
        }

        const totalCost = spec.unitCost * qty;
        if (wallet.balance < totalCost) {
          return jsonResponse(400, {
            error: `Insufficient credits. Need ${totalCost.toLocaleString()} credits (balance: ${wallet.balance.toLocaleString()}).`,
          });
        }

        const arrivesOnDay = factory.day + spec.leadTimeDays;
        const poId = `PO-${factory.day}${Math.floor(100 + Math.random() * 900)}`;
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

        const updated = await settleWalletDelta(wallet, wallet.balance - totalCost, { factory });
        return jsonResponse(200, formatResponse(updated, factory, `${poId} placed — arrives on Day ${arrivesOnDay}.`));
      }

      if (action === 'build_cabinets') {
        const spec = body.materialId ? MATERIALS[body.materialId] : undefined;
        const qty = Math.floor(Number(body.quantity ?? 0));

        if (!spec) return jsonResponse(400, { error: 'Unknown material selected.' });
        if (!Number.isFinite(qty) || qty < 1) {
          return jsonResponse(400, { error: 'Build quantity must be at least 1 cabinet.' });
        }

        const remainingCapacity = factory.dailyCapacity - factory.builtToday;
        if (qty > remainingCapacity) {
          return jsonResponse(400, {
            error:
              remainingCapacity <= 0
                ? 'Shop capacity reached for today. Click End Day / Next Shift to reset capacity.'
                : `Only ${remainingCapacity} unit(s) of shop capacity left today.`,
          });
        }

        const onHand = factory.rawInventory[spec.id] ?? 0;
        if (qty > onHand) {
          return jsonResponse(400, {
            error: `Not enough ${spec.name} on hand (${onHand} sheet(s) available).`,
          });
        }

        factory.rawInventory[spec.id] = onHand - qty;
        const tKey = tierToKey(spec.tier);
        factory.finishedInventory[tKey] = (factory.finishedInventory[tKey] ?? 0) + qty;
        factory.builtToday += qty;

        pushFactoryEvent(factory, {
          type: 'PRODUCTION_COMPLETED',
          summary: `Built ${qty}× Tier ${spec.tier} cabinet(s) from ${spec.name}.`,
        });

        const updated = await settleWalletDelta(wallet, wallet.balance, { factory });
        return jsonResponse(
          200,
          formatResponse(updated, factory, `Built ${qty}× Tier ${spec.tier} cabinet(s) on the floor.`),
        );
      }

      if (action === 'accept_contract') {
        if (factory.activeContracts.length >= MAX_ACTIVE_CONTRACTS) {
          return jsonResponse(400, {
            error: `You can only hold ${MAX_ACTIVE_CONTRACTS} active customer contracts at once.`,
          });
        }

        const idx = factory.availableContracts.findIndex((c) => c.contractId === body.contractId);
        if (idx === -1) return jsonResponse(404, { error: 'Contract is no longer available on the board.' });

        const [picked] = factory.availableContracts.splice(idx, 1);
        picked.acceptedOnDay = factory.day;
        picked.dueOnDay = factory.day + picked.leadTimeDays;
        factory.activeContracts.push(picked);

        pushFactoryEvent(factory, {
          type: 'CONTRACT_ACCEPTED',
          summary: `Accepted ${picked.contractId} (${picked.customerName}): ${picked.quantity}× Tier ${picked.minTier}+ due Day ${picked.dueOnDay}.`,
        });

        const updated = await settleWalletDelta(wallet, wallet.balance, { factory });
        return jsonResponse(
          200,
          formatResponse(updated, factory, `Accepted ${picked.contractId} — ship by Day ${picked.dueOnDay}.`),
        );
      }

      if (action === 'ship_contract') {
        const idx = factory.activeContracts.findIndex((c) => c.contractId === body.contractId);
        if (idx === -1) return jsonResponse(404, { error: 'Active contract not found.' });

        const contract = factory.activeContracts[idx];
        const chosenTier: QualityTier =
          body.shipTier === 1 || body.shipTier === 2 || body.shipTier === 3
            ? body.shipTier
            : contract.minTier;

        if (chosenTier < contract.minTier) {
          return jsonResponse(400, {
            error: `${contract.customerName} requires Tier ${contract.minTier}+ quality cabinets.`,
          });
        }

        const tKey = tierToKey(chosenTier);
        const availableFinished = factory.finishedInventory[tKey] ?? 0;
        if (availableFinished < contract.quantity) {
          return jsonResponse(400, {
            error: `Need ${contract.quantity}× Tier ${chosenTier} finished cabinets to ship (${availableFinished} ready).`,
          });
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

        const updated = await settleWalletDelta(wallet, wallet.balance + contract.totalPayout, { factory });
        return jsonResponse(
          200,
          formatResponse(
            updated,
            factory,
            `Shipped ${contract.contractId}! Earned +${contract.totalPayout.toLocaleString()} credits.`,
          ),
        );
      }

      if (action === 'next_day') {
        factory.day += 1;
        factory.builtToday = 0;

        let newBalance = wallet.balance;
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

        const updated = await settleWalletDelta(wallet, newBalance, { factory });
        const summaryNotice =
          notes.length > 0
            ? `Day ${factory.day}: ${notes.join(' · ')} (overhead -${overheadPaid} cr).`
            : `Day ${factory.day} started — shop overhead -${overheadPaid} cr, fresh contracts posted.`;
        return jsonResponse(200, formatResponse(updated, factory, summaryNotice));
      }

      return jsonResponse(400, { error: `Unknown factory action: ${String(action)}` });
    }

    return jsonResponse(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Factory API error:', err);
    return jsonResponse(500, { error: 'Internal server error processing Factory request.' });
  }
};
