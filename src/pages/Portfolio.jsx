import { lazy, Suspense } from 'react';
import { motion } from 'framer-motion';
import { ArrowDown, ArrowRight, ArrowUpRight, Github, Instagram, Linkedin, MoveDownRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ProjectCard from '../components/ProjectCard';
import Reveal from '../components/Reveal';
import ContactForm from '../components/ContactForm';
import { usePortfolio } from '../context/PortfolioContext';
import { safeHttpUrl, safeMailto } from '../utils/safeUrl';

const ModelViewer = lazy(() => import('../components/ModelViewer'));

function SocialLinks({ socials }) {
  const links = [
    { key: 'github', label: 'GitHub', Icon: Github },
    { key: 'linkedin', label: 'LinkedIn', Icon: Linkedin },
    { key: 'instagram', label: 'Instagram', Icon: Instagram },
  ];
  return <div className="social-links">{links.map(({ key, label, Icon }) => ({ key, label, Icon, href: safeHttpUrl(socials?.[key]) })).filter(({ href }) => href).map(({ key, label, Icon, href }) => (
    <a href={href} key={key} target="_blank" rel="noopener noreferrer" aria-label={label}><Icon size={17} /></a>
  ))}</div>;
}

export default function Portfolio() {
  const { profile, about, skills, projects } = usePortfolio();
  const nameParts = profile.name.trim().split(/\s+/);
  const firstName = nameParts.shift() || profile.name;
  const remainingName = nameParts.join(' ');
  const featured = projects.filter((project) => project.published && project.featured).slice(0, 3);
  const groupedSkills = skills.slice().sort((a, b) => a.order - b.order).reduce((groups, skill) => {
    (groups[skill.category || 'Other'] ||= []).push(skill);
    return groups;
  }, {});

  return (
    <>
      <Navbar />
      <main>
        <section className="hero section-shell" id="home">
          <div className="hero-gridline" aria-hidden="true" />
          <div className="hero-copy">
            <Reveal>
              <p className="eyebrow hero-kicker"><span className="status-dot" /> BUILDING WITH INTENTION <span className="kicker-slash">/</span> TAMIL NADU, IN</p>
              <h1 className="display-name">{firstName}<span className="name-last">{remainingName}</span></h1>
              <p className="hero-role">{profile.title}</p>
              <p className="hero-intro">{profile.introduction}</p>
              {!!profile.statements?.length && <ul className="hero-profile-notes">{profile.statements.filter(Boolean).map((statement, index) => <li key={`${statement}-${index}`}>{statement}</li>)}</ul>}
              <div className="hero-actions">
                <a className="button button-primary" href="#projects">Explore my work <ArrowRight size={17} /></a>
                <a className="button button-quiet" href={safeMailto(profile.email) || '#contact'}>Get in touch <MoveDownRight size={16} /></a>
              </div>
              <div className="hero-socials"><SocialLinks socials={profile.socials} /><span className="hero-social-note">FIND ME AROUND THE WEB</span></div>
            </Reveal>
          </div>
          <motion.div className="hero-portrait-wrap" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, ease: 'easeOut' }}>
            <div className="portrait-index"><span>FIG. 01</span><span>THE MAKER</span></div>
            <div className="portrait-frame"><img src={profile.image} alt={profile.name} /></div>
            <span className="portrait-side-note">DESIGNING / DEVELOPING / LEARNING</span>
            <span className="floating-code code-top">{'{ }'}</span>
            <span className="floating-code code-bottom">&lt;/&gt;</span>
            <div className="model-source-card">
              <div className="model-card-heading"><span className="model-live-dot" /> LIVE OBJECT <span className="source-count">01 / 01</span></div>
              <div className="model-card-content">
                <Suspense fallback={<div className="model-preview model-preview-fallback"><span className="model-fallback-mark">&lt;3D /&gt;</span></div>}><ModelViewer /></Suspense>
                <div className="model-card-copy"><span className="model-object-name">FORM / 001</span><p>An interactive form study shaped in Blender.</p><span className="model-card-status">Realtime · 3D</span></div>
              </div>
              <span className="model-card-footnote">MOVE YOUR CURSOR · EXPLORE THE OBJECT</span>
            </div>
          </motion.div>
          <a className="scroll-cue" href="#about"><span>SCROLL TO EXPLORE</span><ArrowDown size={15} /></a>
          <span className="hero-index">01 — 05</span>
        </section>

        <section className="about-section section-shell section-pad" id="about">
          <Reveal className="section-heading-row"><div><p className="eyebrow"><span className="section-number">01</span> A LITTLE ABOUT ME</p><h2 className="section-title">CURIOUS<br /><span className="title-outline">BY DESIGN.</span></h2></div><span className="decor-code">const <i>curiosity</i> = true;</span></Reveal>
          <div className="about-layout">
            <Reveal className="about-main-copy"><span className="copy-mark">“</span><p>{about.description}</p><p className="about-background">{about.background}</p>{about.contentBlocks?.filter((block) => block.title || block.text).map((block, index) => <div className="about-content-block" key={`${block.title}-${index}`}>{block.title && <h3>{block.title}</h3>}{block.text && <p>{block.text}</p>}</div>)}</Reveal>
            <Reveal className="about-aside" delay={0.12}>
              <div className="aside-rule" />
              <div className="detail-block"><span className="eyebrow">CURRENT CHAPTER</span><p>{about.education}</p></div>
              <div className="detail-block"><span className="eyebrow">THINGS I KEEP COMING BACK TO</span><div className="interest-list">{about.interests.map((interest) => <span key={interest}>{interest}<ArrowUpRight size={13} /></span>)}</div></div>
              <span className="about-aside-code">&lt;about me /&gt;</span>
            </Reveal>
          </div>
        </section>

        <section className="skills-section section-shell section-pad" id="skills">
          <Reveal className="section-heading-row skills-heading"><div><p className="eyebrow"><span className="section-number">02</span> WHAT I’M LEARNING</p><h2 className="section-title">TOOLS OF<br /><span className="title-outline">THE TRADE.</span></h2></div><p className="section-aside-text">A growing toolkit, shaped by<br />practice and plenty of curiosity.</p></Reveal>
          <div className="skills-groups">{Object.entries(groupedSkills).map(([category, items], groupIndex) => (
            <Reveal className="skill-group" key={category} delay={groupIndex * 0.06}>
              <span className="skill-category">{category}<span>({String(items.length).padStart(2, '0')})</span></span>
              <div className="skill-list">{items.map((skill) => <span className="skill-item" key={skill.id}>{skill.name}<ArrowUpRight size={15} /></span>)}</div>
            </Reveal>
          ))}</div>
          <span className="skills-code-deco">useState<span>()</span></span>
        </section>

        <section className="projects-section section-shell section-pad" id="projects">
          <Reveal className="section-heading-row projects-heading"><div><p className="eyebrow"><span className="section-number">03</span> SELECTED WORK</p><h2 className="section-title">MADE WITH<br /><span className="title-outline">INTENTION.</span></h2></div><Link className="text-link" to="/projects">VIEW ALL PROJECTS <ArrowUpRight size={16} /></Link></Reveal>
          <div className="project-grid">{featured.length ? featured.map((project, index) => <Reveal key={project.id} delay={index * 0.08}><ProjectCard project={project} index={index} /></Reveal>) : <p className="empty-state">Projects marked as featured will appear here.</p>}</div>
          <div className="project-endline"><span>MORE EXPERIMENTS IN PROGRESS</span><span>↘</span></div>
        </section>

        <section className="contact-section section-shell section-pad" id="contact">
          <Reveal className="contact-topline"><p className="eyebrow"><span className="section-number">04</span> HAVE A GOOD IDEA?</p><span className="decor-code">return <i>hello</i>();</span></Reveal>
          <Reveal className="contact-content"><h2>LET’S MAKE<br /><span className="title-outline">IT MATTER.</span></h2><ContactForm recipient={profile.email} /></Reveal>
          <div className="contact-3d-corner" aria-label="Animated 3D design element">
            <Suspense fallback={<div className="model-preview model-preview-fallback contact-model-fallback"><span className="model-fallback-mark">&lt;3D /&gt;</span></div>}><ModelViewer className="contact-model-preview" variant="corner" /></Suspense>
          </div>
          <footer className="site-footer">
            <Link className="footer-monogram" to="/">MR<span>.</span></Link>
            <div>
              <a href={safeMailto(profile.email) || '#contact'}>{profile.email}</a>
              <SocialLinks socials={profile.socials} />
            </div>
            <span className="copyright">© {new Date().getFullYear()} {profile.name}. MADE WITH CURIOSITY.</span>
            <a className="back-top" href="#home">BACK TO TOP ↑</a>
          </footer>
        </section>
      </main>
    </>
  );
}
