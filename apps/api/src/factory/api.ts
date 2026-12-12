import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { STARTING_CREDITS } from '../blackjack/engine.js';
import {
  createInitialFactoryState,
  generateContractBoard,
  MATERIAL_LIST,
  MATERIALS,
  MAX_ACTIVE_CONTRACTS,
  pushFactoryEvent,
  tierToKey,
  type FactoryState,
  type MaterialId,
  type QualityTier,
} from './engine.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME || '';

interface SharedPlayerRecord {
  userId: string;
  email: string;
  name: string;
  balance: number;
  handsPlayed: number;
  handsWon: number;
  peakBalance: number;
  factory?: FactoryState;
  outOfCredits?: 'YES';
  lastPlayedAt: string;
  lastRefillAt?: string;
}

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

function getIdentity(event: APIGatewayProxyEventV2WithJWTAuthorizer) {
  const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
  const userId = String(claims.sub || '');
  const email = String(claims.email || '');
  const name = String(claims.name || email.split('@')[0] || 'Operator');
  return { userId, email, name };
}

async function getOrCreateSharedPlayer(
  userId: string,
  email: string,
  name: string,
): Promise<{ record: SharedPlayerRecord; factory: FactoryState }> {
  const existing = await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { userId } }));

  if (existing.Item) {
    const rec = existing.Item as SharedPlayerRecord;
    if (rec.factory) {
      return { record: rec, factory: rec.factory };
    }
    const freshFactory = createInitialFactoryState();
    await ddb.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { userId },
        UpdateExpression: 'SET factory = :f',
        ExpressionAttributeValues: { ':f': freshFactory },
      }),
    );
    return { record: { ...rec, factory: freshFactory }, factory: freshFactory };
  }

  const now = new Date().toISOString();
  const freshFactory = createInitialFactoryState();
  const fresh: SharedPlayerRecord = {
    userId,
    email,
    name,
    balance: STARTING_CREDITS,
    handsPlayed: 0,
    handsWon: 0,
    peakBalance: STARTING_CREDITS,
    factory: freshFactory,
    lastPlayedAt: now,
  };

  await ddb.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: fresh,
    }),
  );

  return { record: fresh, factory: freshFactory };
}

async function persistPlayerAndFactory(
  record: SharedPlayerRecord,
  newBalance: number,
  factory: FactoryState,
): Promise<SharedPlayerRecord> {
  const safeBalance = Math.max(0, Math.floor(newBalance));
  const peakBalance = Math.max(record.peakBalance ?? STARTING_CREDITS, safeBalance);
  const now = new Date().toISOString();
  const isBroke = safeBalance <= 0;

  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { userId: record.userId },
      UpdateExpression: isBroke
        ? 'SET balance = :b, peakBalance = :pb, factory = :f, lastPlayedAt = :now, outOfCredits = :ooc'
        : 'SET balance = :b, peakBalance = :pb, factory = :f, lastPlayedAt = :now REMOVE outOfCredits',
      ExpressionAttributeValues: isBroke
        ? { ':b': safeBalance, ':pb': peakBalance, ':f': factory, ':now': now, ':ooc': 'YES' }
        : { ':b': safeBalance, ':pb': peakBalance, ':f': factory, ':now': now },
    }),
  );

  return {
    ...record,
    balance: safeBalance,
    peakBalance,
    factory,
    lastPlayedAt: now,
    outOfCredits: isBroke ? 'YES' : undefined,
  };
}

function formatResponse(record: SharedPlayerRecord, factory: FactoryState, notice?: string) {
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
  if (!TABLE_NAME) {
    return json(500, { error: 'TABLE_NAME not configured' });
  }

  const { userId, email, name } = getIdentity(event);
  if (!userId) {
    return json(401, { error: 'Unauthorized' });
  }

  const routeKey = event.routeKey || `${event.requestContext.http.method} ${event.rawPath}`;

  try {
    const { record, factory } = await getOrCreateSharedPlayer(userId, email, name);

    if (routeKey === 'GET /factory/state') {
      return json(200, formatResponse(record, factory));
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

      // 1. Order raw materials from vendor (creates in-transit PO)
      if (action === 'order_material') {
        const materialId = body.materialId;
        const spec = materialId ? MATERIALS[materialId] : undefined;
        const qty = Math.floor(Number(body.quantity ?? 0));

        if (!spec) {
          return json(400, { error: 'Unknown material selected.' });
        }
        if (!Number.isFinite(qty) || qty < 1 || qty > 25) {
          return json(400, { error: 'Order quantity must be between 1 and 25 sheets.' });
        }

        const totalCost = spec.unitCost * qty;
        if (record.balance < totalCost) {
          return json(400, {
            error: `Insufficient credits. Need ${totalCost.toLocaleString()} credits (balance: ${record.balance.toLocaleString()}).`,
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

        const updated = await persistPlayerAndFactory(record, record.balance - totalCost, factory);
        return json(200, formatResponse(updated, factory, `${poId} placed — arrives on Day ${arrivesOnDay}.`));
      }

      // 2. Build cabinets from raw material on hand (1 sheet = 1 cabinet, limited by daily capacity)
      if (action === 'build_cabinets') {
        const materialId = body.materialId;
        const spec = materialId ? MATERIALS[materialId] : undefined;
        const qty = Math.floor(Number(body.quantity ?? 0));

        if (!spec) {
          return json(400, { error: 'Unknown material selected.' });
        }
        if (!Number.isFinite(qty) || qty < 1) {
          return json(400, { error: 'Build quantity must be at least 1 cabinet.' });
        }

        const remainingCapacity = factory.dailyCapacity - factory.builtToday;
        if (qty > remainingCapacity) {
          return json(400, {
            error:
              remainingCapacity <= 0
                ? 'Shop capacity reached for today. Click End Day / Next Shift to reset capacity.'
                : `Only ${remainingCapacity} unit(s) of shop capacity left today.`,
          });
        }

        const onHand = factory.rawInventory[spec.id] ?? 0;
        if (qty > onHand) {
          return json(400, {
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

        const updated = await persistPlayerAndFactory(record, record.balance, factory);
        return json(
          200,
          formatResponse(updated, factory, `Built ${qty}× Tier ${spec.tier} cabinet(s) on the floor.`),
        );
      }

      // 3. Accept a customer contract from the Order Board
      if (action === 'accept_contract') {
        const contractId = body.contractId;
        if (factory.activeContracts.length >= MAX_ACTIVE_CONTRACTS) {
          return json(400, {
            error: `You can only hold ${MAX_ACTIVE_CONTRACTS} active customer contracts at once.`,
          });
        }

        const idx = factory.availableContracts.findIndex((c) => c.contractId === contractId);
        if (idx === -1) {
          return json(404, { error: 'Contract is no longer available on the board.' });
        }

        const [picked] = factory.availableContracts.splice(idx, 1);
        picked.acceptedOnDay = factory.day;
        picked.dueOnDay = factory.day + picked.leadTimeDays;
        factory.activeContracts.push(picked);

        pushFactoryEvent(factory, {
          type: 'CONTRACT_ACCEPTED',
          summary: `Accepted ${picked.contractId} (${picked.customerName}): ${picked.quantity}× Tier ${picked.minTier}+ due Day ${picked.dueOnDay}.`,
        });

        const updated = await persistPlayerAndFactory(record, record.balance, factory);
        return json(
          200,
          formatResponse(updated, factory, `Accepted ${picked.contractId} — ship by Day ${picked.dueOnDay}.`),
        );
      }

      // 4. Ship / fulfill an active customer contract
      if (action === 'ship_contract') {
        const contractId = body.contractId;
        const idx = factory.activeContracts.findIndex((c) => c.contractId === contractId);
        if (idx === -1) {
          return json(404, { error: 'Active contract not found.' });
        }

        const contract = factory.activeContracts[idx];
        const chosenTier: QualityTier =
          body.shipTier === 1 || body.shipTier === 2 || body.shipTier === 3
            ? body.shipTier
            : contract.minTier;

        if (chosenTier < contract.minTier) {
          return json(400, {
            error: `${contract.customerName} requires Tier ${contract.minTier}+ quality cabinets.`,
          });
        }

        const tKey = tierToKey(chosenTier);
        const availableFinished = factory.finishedInventory[tKey] ?? 0;
        if (availableFinished < contract.quantity) {
          return json(400, {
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

        const updated = await persistPlayerAndFactory(
          record,
          record.balance + contract.totalPayout,
          factory,
        );
        return json(
          200,
          formatResponse(
            updated,
            factory,
            `Shipped ${contract.contractId}! Earned +${contract.totalPayout.toLocaleString()} credits.`,
          ),
        );
      }

      // 5. End Day / Advance Shift (receives arriving POs, applies overhead & overdue chargebacks, refreshes board)
      if (action === 'next_day') {
        factory.day += 1;
        factory.builtToday = 0;

        let newBalance = record.balance;
        const notes: string[] = [];

        // Receive POs arriving on or before the new day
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

        // Deduct daily shop overhead (utilities / facility cost)
        const overheadPaid = Math.min(newBalance, factory.dailyOverhead);
        newBalance -= overheadPaid;
        factory.totalExpenses += overheadPaid;

        // Evaluate missed SLA deadlines -> compliance chargebacks!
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

        // Refresh open customer contract board
        factory.availableContracts = generateContractBoard(factory.day);

        pushFactoryEvent(factory, {
          type: 'SHIFT_CLOSED',
          summary: `Day ${factory.day} shift started. Shop overhead -${overheadPaid} credits; capacity reset to ${factory.dailyCapacity}.`,
          deltaCredits: overheadPaid > 0 ? -overheadPaid : undefined,
        });

        const updated = await persistPlayerAndFactory(record, newBalance, factory);
        const summaryNotice =
          notes.length > 0
            ? `Day ${factory.day}: ${notes.join(' · ')} (overhead -${overheadPaid} cr).`
            : `Day ${factory.day} started — shop overhead -${overheadPaid} cr, fresh contracts posted.`;
        return json(200, formatResponse(updated, factory, summaryNotice));
      }

      return json(400, { error: `Unknown factory action: ${String(action)}` });
    }

    return json(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Factory API error:', err);
    return json(500, { error: 'Internal server error processing Factory request.' });
  }
};
