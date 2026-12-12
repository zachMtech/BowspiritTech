import { Database } from 'lucide-react';
import { SKILL_GROUPS } from '../data/profile';

export function SkillsMatrix() {
  return (
    <section id="skills" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            <Database size={15} />
            Technical Depth
          </span>
          <h2 className="section-title">Skills &amp; Domain Matrix</h2>
          <p className="section-subtitle">
            Rooted in relational database performance, ERP/WMS systems architecture, and pragmatic full-stack delivery.
          </p>
        </div>

        <div className="skills-grid">
          {SKILL_GROUPS.map((group) => (
            <div key={group.id} className="card">
              <div className="card-top">
                <span className="badge badge-cyan mono">{group.tier}</span>
              </div>
              <h3>{group.title}</h3>
              <p className="card-summary">{group.description}</p>
              <div className="tag-row">
                {group.skills.map((skill) => (
                  <span key={skill} className="tag mono">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
