import { ArrowDownRight, ArrowUpRight, Github } from 'lucide-react';
import { safeHttpUrl } from '../utils/safeUrl';

export default function ProjectCard({ project, index = 0 }) {
  const safeDemo = safeHttpUrl(project.demo);
  const safeGithub = safeHttpUrl(project.github);
  const destination = safeDemo || safeGithub;
  const Visual = destination ? 'a' : 'div';
  const visualProps = destination
    ? { href: destination, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Open ${project.title}` }
    : { 'aria-hidden': true };
  return (
    <article className={`project-card project-tone-${index % 3}`}>
      <Visual className="project-visual" {...visualProps}>
        {project.image ? <img src={project.image} alt={`${project.title} preview`} loading="lazy" /> : (
          <div className="project-artwork" aria-hidden="true">
            <span className="art-code">{index % 2 === 0 ? 'function()' : '<div />'}</span>
            <span className="art-orbit art-orbit-one" /><span className="art-orbit art-orbit-two" />
            <span className="art-window"><i /><i /><i /><b>{String(index + 1).padStart(2, '0')}</b></span>
          </div>
        )}
        <span className="project-visual-arrow"><ArrowUpRight size={20} /></span>
      </Visual>
      <div className="project-info">
        <div>
          <p className="eyebrow project-category">{project.category || 'Selected work'} <span>·</span> {String(index + 1).padStart(2, '0')}</p>
          <h3>{project.title}</h3>
        </div>
        <p className="project-description">{project.description}</p>
        <div className="project-bottom">
          <div className="tag-list">{(project.technologies || []).map((tag) => <span className="tag" key={tag}>{tag}</span>)}</div>
          <div className="project-links">
            {safeGithub && <a href={safeGithub} target="_blank" rel="noopener noreferrer" aria-label={`${project.title} on GitHub`}><Github size={16} /></a>}
            {safeDemo && <a href={safeDemo} target="_blank" rel="noopener noreferrer" aria-label={`${project.title} live demo`}><ArrowDownRight size={17} /></a>}
          </div>
        </div>
      </div>
    </article>
  );
}
