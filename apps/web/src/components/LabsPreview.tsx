import { Fragment } from 'react';
import { FlaskConical } from 'lucide-react';
import { LAB_MODULES } from '../data/profile';

export function LabsPreview() {
  return (
    <section id="labs" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            <FlaskConical size={15} />
            Interactive AWS Systems Lab
          </span>
          <h2 className="section-title">What&apos;s Being Built on BowspiritTech</h2>
          <p className="section-subtitle">
            Rather than stopping at a static resume, this platform is expanding into live, clickable AWS systems so
            interviewers and engineering teams can trigger real events, test failure recovery, and inspect the IaC
            behind every module.
          </p>
        </div>

        <div className="labs-grid">
          {LAB_MODULES.map((lab) => (
            <article key={lab.id} className="card">
              <div className="card-top">
                <span className="badge badge-amber mono">{lab.phase}</span>
                <span className="badge badge-green mono">{lab.status}</span>
              </div>

              <div>
                <h3>{lab.title}</h3>
                <p className="card-subtitle">{lab.domain}</p>
              </div>

              <p className="card-summary">{lab.description}</p>

              <div className="flow-strip mono" aria-label={`${lab.title} event flow`}>
                {lab.flowSteps.map((step, index) => (
                  <Fragment key={step}>
                    <span className="flow-node">{step}</span>
                    {index < lab.flowSteps.length - 1 && <span className="flow-arrow">→</span>}
                  </Fragment>
                ))}
              </div>

              <div>
                <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-subtle)', marginBottom: 6 }}>
                  ENGINEERING FOCUS
                </div>
                <div className="tag-row" style={{ paddingTop: 0 }}>
                  {lab.engineeringFocus.map((focus) => (
                    <span key={focus} className="tag mono">
                      {focus}
                    </span>
                  ))}
                </div>
              </div>

              <div className="tag-row">
                {lab.awsServices.map((svc) => (
                  <span key={svc} className="badge badge-cyan mono">
                    {svc}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
