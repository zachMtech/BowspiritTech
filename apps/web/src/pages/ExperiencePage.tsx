import { ArrowRight, Layers, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ExperienceEducation } from '../components/ExperienceEducation';

export function ExperiencePage() {
  return (
    <>
      <ExperienceEducation />

      <section style={{ padding: '0 0 72px' }}>
        <div className="container">
          <div className="dive-cta-banner">
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.14rem' }}>
                Want the deeper engineering breakdown?
              </h3>
              <p className="card-summary" style={{ margin: 0 }}>
                Check out the production platforms I architected or unlock the Insider Lab for Architecture Decision
                Records and the Interviewer Kit.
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
