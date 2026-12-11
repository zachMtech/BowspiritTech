import { ArrowRight, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ArchitectureBlueprint } from '../components/ArchitectureBlueprint';
import { LabsPreview } from '../components/LabsPreview';

export function ArchitecturePage() {
  return (
    <>
      <ArchitectureBlueprint />
      <LabsPreview />

      <section style={{ padding: '0 0 72px' }}>
        <div className="container">
          <div className="dive-cta-banner">
            <div>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.14rem' }}>
                Ready to test the interactive simulators &amp; read the ADRs?
              </h3>
              <p className="card-summary" style={{ margin: 0 }}>
                Jump into the email-verified Insider Lab to run the 2D kerf-aware nesting optimizer and ERP DLQ replay
                sandbox right in your browser.
              </p>
            </div>
            <Link to="/labs" className="btn btn-primary">
              <Sparkles size={15} />
              Dive Deeper
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
