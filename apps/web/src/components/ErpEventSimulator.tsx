import { useState } from 'react';
import { AlertTriangle, Play, RefreshCw, Send, Zap } from 'lucide-react';

interface PipelineEvent {
  id: string;
  correlationId: string;
  orderNumber: string;
  channel:
    | 'Home Depot .COM (850)'
    | 'Home Depot SOS (850)'
    | 'Home Depot DFC (850)'
    | "Lowe's SOS (850)"
    | 'Costco .COM (850)'
    | 'Wayfair API';
  stage: 'Completed' | 'Retried -> Completed' | 'Dead-Letter Queue (DLQ)';
  attempts: number;
  detail: string;
  timestamp: string;
}

const CHANNELS: PipelineEvent['channel'][] = [
  'Home Depot .COM (850)',
  'Home Depot SOS (850)',
  'Home Depot DFC (850)',
  "Lowe's SOS (850)",
  'Costco .COM (850)',
  'Wayfair API',
];

export function ErpEventSimulator() {
  const [faultMode, setFaultMode] = useState<'healthy' | 'transient' | 'poison'>('healthy');
  const [events, setEvents] = useState<PipelineEvent[]>([
    {
      id: 'evt-seed-1',
      correlationId: 'corr-9a4f2c',
      orderNumber: 'SO-84219',
      channel: 'Home Depot .COM (850)',
      stage: 'Completed',
      attempts: 1,
      detail: 'EventBridge → SQS → WMS Inventory Reserved + UCC-128 Ready',
      timestamp: 'Initial sample',
    },
  ]);
  const [orderSeq, setOrderSeq] = useState(84220);

  const dlqItems = events.filter((e) => e.stage === 'Dead-Letter Queue (DLQ)');

  const dispatchOrder = () => {
    const num = orderSeq;
    setOrderSeq((n) => n + 1);
    const channel = CHANNELS[num % CHANNELS.length];
    const correlationId = `corr-${Math.random().toString(16).slice(2, 8)}`;
    const timestamp = new Date().toLocaleTimeString();

    let next: PipelineEvent;
    if (faultMode === 'healthy') {
      next = {
        id: `evt-${num}`,
        correlationId,
        orderNumber: `SO-${num}`,
        channel,
        stage: 'Completed',
        attempts: 1,
        detail: 'EventBridge rule matched → SQS worker committed idempotently (42ms)',
        timestamp,
      };
    } else if (faultMode === 'transient') {
      next = {
        id: `evt-${num}`,
        correlationId,
        orderNumber: `SO-${num}`,
        channel,
        stage: 'Retried -> Completed',
        attempts: 2,
        detail: 'Attempt 1 hit ERP lock timeout → SQS visibility retry succeeded with same idempotency key',
        timestamp,
      };
    } else {
      next = {
        id: `evt-${num}`,
        correlationId,
        orderNumber: `SO-${num}`,
        channel,
        stage: 'Dead-Letter Queue (DLQ)',
        attempts: 3,
        detail: 'Invalid SKU cross-reference after 3 receives → isolated in SQS DLQ; zero queue blockage',
        timestamp,
      };
    }

    setEvents((prev) => [next, ...prev].slice(0, 8));
  };

  const replayDlq = () => {
    const timestamp = new Date().toLocaleTimeString();
    setEvents((prev) =>
      prev.map((evt) =>
        evt.stage === 'Dead-Letter Queue (DLQ)'
          ? {
              ...evt,
              stage: 'Retried -> Completed',
              attempts: evt.attempts + 1,
              detail: 'Replayed from SQS DLQ after SKU fix → idempotent consumer processed cleanly',
              timestamp,
            }
          : evt,
      ),
    );
  };

  return (
    <div className="sim-box">
      <div className="sim-header">
        <div>
          <div className="eyebrow mono" style={{ marginBottom: 4 }}>
            <Zap size={14} />
            Phase 2 Interactive Preview · Client-Side Simulation
          </div>
          <h4 style={{ margin: 0, fontSize: '1.04rem' }}>ERP → EventBridge → SQS → WMS / DLQ Replay</h4>
        </div>
        <span className="badge badge-amber mono">DLQ Depth: {dlqItems.length}</span>
      </div>

      <p className="card-summary" style={{ margin: 0 }}>
        Test how an event-driven manufacturing pipeline handles normal throughput, transient ERP lock timeouts, and
        poison messages without blocking healthy orders.{' '}
        <em>(Live AWS EventBridge/SQS backend deploys in Phase 2.)</em>
      </p>

      <div className="sim-controls" style={{ justifyContent: 'space-between' }}>
        <div className="sim-controls">
          <button
            type="button"
            className={`filter-pill mono ${faultMode === 'healthy' ? 'active' : ''}`}
            onClick={() => setFaultMode('healthy')}
          >
            Healthy Path
          </button>
          <button
            type="button"
            className={`filter-pill mono ${faultMode === 'transient' ? 'active' : ''}`}
            onClick={() => setFaultMode('transient')}
          >
            Transient Timeout
          </button>
          <button
            type="button"
            className={`filter-pill mono ${faultMode === 'poison' ? 'active' : ''}`}
            onClick={() => setFaultMode('poison')}
          >
            <AlertTriangle size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
            Poison Pill (→ DLQ)
          </button>
        </div>

        <div className="sim-controls">
          <button type="button" className="btn btn-primary" onClick={dispatchOrder} style={{ padding: '8px 14px' }}>
            <Send size={14} />
            Dispatch ERP Order
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={replayDlq}
            disabled={dlqItems.length === 0}
            style={{ padding: '8px 14px', opacity: dlqItems.length === 0 ? 0.5 : 1 }}
          >
            <RefreshCw size={14} />
            Replay DLQ ({dlqItems.length})
          </button>
        </div>
      </div>

      <div className="event-log">
        {events.map((evt) => (
          <div key={evt.id} className="event-row">
            <div className="event-row-top mono">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Play size={12} color="var(--accent)" />
                <strong>{evt.orderNumber}</strong>
                <span className="tag">{evt.channel}</span>
                <span style={{ color: 'var(--text-subtle)', fontSize: '0.75rem' }}>{evt.correlationId}</span>
              </div>
              <span
                className={`badge ${
                  evt.stage === 'Dead-Letter Queue (DLQ)'
                    ? 'badge-amber'
                    : evt.stage === 'Completed'
                      ? 'badge-green'
                      : 'badge-cyan'
                }`}
              >
                {evt.stage} · {evt.attempts}×
              </span>
            </div>
            <div className="event-row-detail">
              <span>{evt.detail}</span>
              <span className="mono" style={{ color: 'var(--text-subtle)', fontSize: '0.74rem' }}>
                {evt.timestamp}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
