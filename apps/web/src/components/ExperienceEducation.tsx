import { Briefcase, GraduationCap } from 'lucide-react';
import { EDUCATION, EXPERIENCE } from '../data/profile';

export function ExperienceEducation() {
  return (
    <section id="experience" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            <Briefcase size={15} />
            Background
          </span>
          <h2 className="section-title">Experience &amp; Education</h2>
        </div>

        <div className="exp-grid">
          {EXPERIENCE.map((item) => (
            <article key={item.company} className="card">
              <div className="card-top">
                <span className="badge badge-cyan mono">{item.period}</span>
                <span className="card-subtitle" style={{ margin: 0 }}>
                  {item.location}
                </span>
              </div>
              <div>
                <h3>{item.role}</h3>
                <p className="card-subtitle">{item.company}</p>
              </div>
              <ul className="bullet-list">
                {item.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </article>
          ))}

          <article className="card">
            <div className="card-top">
              <span className="badge badge-amber mono">{EDUCATION.period}</span>
              <GraduationCap size={18} color="var(--amber)" />
            </div>
            <div>
              <h3>{EDUCATION.school}</h3>
              <p className="card-subtitle">
                {EDUCATION.program} · {EDUCATION.location}
              </p>
            </div>
            <p className="card-summary">Core computer science &amp; database systems foundations:</p>
            <div className="tag-row">
              {EDUCATION.focus.map((topic) => (
                <span key={topic} className="tag mono">
                  {topic}
                </span>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
