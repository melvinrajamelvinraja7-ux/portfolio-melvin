import { useMemo, useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ProjectCard from '../components/ProjectCard';
import Reveal from '../components/Reveal';
import { usePortfolio } from '../context/PortfolioContext';

export default function ProjectsPage() {
  const { projects } = usePortfolio();
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const published = projects.filter((project) => project.published);
  const categories = ['All', ...new Set(published.map((project) => project.category).filter(Boolean))];
  const filtered = useMemo(() => published.filter((project) => {
    const matchesCategory = category === 'All' || project.category === category;
    const query = search.trim().toLowerCase();
    return matchesCategory && (!query || `${project.title} ${project.description} ${(project.technologies || []).join(' ')}`.toLowerCase().includes(query));
  }), [published, category, search]);

  return <>
    <Navbar />
    <main className="all-projects-page section-shell">
      <Reveal className="projects-page-head">
        <Link className="back-link" to="/#projects"><ArrowLeft size={15} /> BACK TO PORTFOLIO</Link>
        <p className="eyebrow"><span className="section-number">ARCHIVE / 01</span> IDEAS MADE TANGIBLE</p>
        <h1 className="section-title">ALL THE<br /><span className="title-outline">GOOD STUFF.</span></h1>
        <p className="projects-page-description">A growing collection of projects, prototypes and small experiments.</p>
      </Reveal>
      <div className="project-filters">
        <div className="category-tabs" aria-label="Filter by project category">{categories.map((item) => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div>
        <label className="project-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search projects" aria-label="Search projects" /><span>/</span></label>
      </div>
      <div className="project-grid archive-grid">{filtered.length ? filtered.map((project, index) => <Reveal key={project.id} delay={(index % 3) * 0.06}><ProjectCard project={project} index={index} /></Reveal>) : <p className="empty-state">No projects match this search. Try a different phrase.</p>}</div>
      <footer className="archive-footer"><span>{String(filtered.length).padStart(2, '0')} PROJECTS SHOWN</span><Link to="/#contact">SAY HELLO ↗</Link></footer>
    </main>
  </>;
}
