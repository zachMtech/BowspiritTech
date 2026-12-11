import { useState } from 'react';
import { Cpu, Layers } from 'lucide-react';
import { FLAGSHIP_PROJECTS, type FlagshipProject, type ProjectCategory } from '../data/profile';

const CATEGORIES: ProjectCategory[] = ['All', 'ERP & MES', 'WMS & Logistics', 'B2B / EDI', 'Algorithms & AI'];

function NestingMiniVisual() {
  return (
    <div className="mini-visual">
      <div className="mini-visual-caption mono">
        <span>In-House 2D Guillotine / BFD Layout</span>
        <span>kerf: 3.2mm · BlueCell replacement</span>
      </div>
      <svg viewBox="0 0 360 88" width="100%" height="74" role="img" aria-label="2D board nesting layout visualization">
        <rect x="2" y="2" width="356" height="84" rx="4" fill="#0b1220" stroke="#334155" strokeWidth="1.2" />
        <rect x="6" y="6" width="118" height="44" rx="2" fill="#38bdf8" fillOpacity="0.2" stroke="#38bdf8" strokeWidth="1" />
        <rect x="128" y="6" width="96" height="44" rx="2" fill="#38bdf8" fillOpacity="0.16" stroke="#38bdf8" strokeWidth="1" />
        <rect x="228" y="6" width="84" height="44" rx="2" fill="#f59e0b" fillOpacity="0.18" stroke="#f59e0b" strokeWidth="1" />
        <rect x="6" y="54" width="154" height="28" rx="2" fill="#34d399" fillOpacity="0.18" stroke="#34d399" strokeWidth="1" />
        <rect x="164" y="54" width="148" height="28" rx="2" fill="#38bdf8" fillOpacity="0.15" stroke="#38bdf8" strokeWidth="1" />
        <rect x="316" y="6" width="38" height="76" rx="2" fill="none" stroke="#64748b" strokeDasharray="3 3" strokeWidth="1" />
        <text x="14" y="26" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono, monospace">SIDE_L · 762x420</text>
        <text x="136" y="26" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono, monospace">SIDE_R</text>
        <text x="236" y="26" fill="#fcd34d" fontSize="9" fontFamily="JetBrains Mono, monospace">SHELF_A</text>
        <text x="14" y="71" fill="#a7f3d0" fontSize="9" fontFamily="JetBrains Mono, monospace">BACK_PANEL · 940x240</text>
        <text x="172" y="71" fill="#e2e8f0" fontSize="9" fontFamily="JetBrains Mono, monospace">TOE_KICK · 890x240</text>
        <text x="321" y="47" fill="#64748b" fontSize="8" fontFamily="JetBrains Mono, monospace">off</text>
      </svg>
    </div>
  );
}

function ProjectCard({ project }: { project: FlagshipProject }) {
  return (
    <article className="card">
      <div className="card-top">
        <span className="badge badge-cyan mono">{project.category}</span>
        <span className="badge badge-amber mono">{project.impactBadge}</span>
      </div>

      <div>
        <h3>{project.title}</h3>
        <p className="card-subtitle">{project.subtitle}</p>
      </div>

      <p className="card-summary">{project.summary}</p>

      {project.visual === 'nesting' && <NestingMiniVisual />}

      <ul className="bullet-list">
        {project.highlights.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>

      <div className="tag-row">
        {project.stack.map((tech) => (
          <span key={tech} className="tag mono">
            {tech}
          </span>
        ))}
      </div>
    </article>
  );
}

export function FlagshipSystems() {
  const [selected, setSelected] = useState<ProjectCategory>('All');

  const filtered =
    selected === 'All'
      ? FLAGSHIP_PROJECTS
      : FLAGSHIP_PROJECTS.filter((project) => project.category === selected);

  return (
    <section id="systems" className="section">
      <div className="container">
        <div className="section-header">
          <span className="eyebrow mono">
            <Layers size={15} />
            Production Track Record
          </span>
          <h2 className="section-title">Flagship Systems &amp; Architecture</h2>
          <p className="section-subtitle">
            Real-world platforms shipped across multi-facility manufacturing plants, warehouse floors, B2B retail EDI
            pipelines, and automated optimization engines.
          </p>
        </div>

        <div className="filter-bar" role="tablist" aria-label="Filter projects by domain">
          {CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selected === category}
              className={`filter-pill mono ${selected === category ? 'active' : ''}`}
              onClick={() => setSelected(category)}
            >
              {category}
            </button>
          ))}
        </div>

        <div className="projects-grid">
          {filtered.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>

        <div style={{ marginTop: 18, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-subtle)', fontSize: '0.84rem' }}>
          <Cpu size={15} />
          <span>
            Architecture highlights are presented from production experience while keeping proprietary employer source
            code and data strictly private.
          </span>
        </div>
      </div>
    </section>
  );
}
