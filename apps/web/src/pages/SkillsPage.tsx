import { ArrowRight, Layers, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SkillsMatrix } from '../components/SkillsMatrix';

export function SkillsPage() {
  return (
    <>
      <SkillsMatrix />

      <section style={{ padding: '0 0 72px' }}>
        <div className="container">
          <div className="dive-cta-banner">
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.14rem' }}>
                See these technologies applied in production
              </h3>
              <p className="card-summary" style={{ margin: 0 }}>
                Browse the Flagship Systems built with this stack, or step into the Insider Lab for ADRs and interactive
                simulators.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link to="/systems" className="btn btn-secondary">
                <Layers size={15} />
                Flagship Systems
              </Link>
              <Link to="/labs" className="btn btn-primary">
                <Sparkles size={15} />
                Dive Deeper
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
