import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { profile, education, experience, projects, leadership, skills } from './data/content';
import SpinningTop from './motion/SpinningTop';
import FooterLanding from './motion/FooterLanding';
import TouchWord from './motion/TouchWord';
import PlayfulSquares from './motion/PlayfulSquares';
import NameLetters from './motion/NameLetters';
import PageCollapse from './motion/PageCollapse';
import RainbowBar from './motion/RainbowBar';
import CopyEmail from './motion/CopyEmail';
import Terminal from './motion/Terminal';
import KoiPond from './motion/KoiPond';
import StylePanel from './components/StylePanel';
import { PaletteProvider } from './context/PaletteContext';
import { MotionProvider } from './context/MotionContext';
import { VersionProvider, useVersion } from './context/VersionContext';
import './index.css';

// Load Matter.js and PhysicsHero only when the hidden physics mode is active.
const PhysicsHero = lazy(() => import('./motion/PhysicsHero'));
const Arrow = () => <span aria-hidden="true">↗</span>;
const resume = `${import.meta.env.BASE_URL}${profile.resume}`;
const External = ({ href, children, ...props }) => <a href={href} target="_blank" rel="noreferrer" {...props}>{children}</a>;
function Navigation() {
  const [open, setOpen] = useState(false);
  useEffect(() => { const close = event => { if (event.key === 'Escape') setOpen(false); }; window.addEventListener('keydown', close); return () => window.removeEventListener('keydown', close); }, []);
  return <header className="site-header"><RainbowBar /><nav className="nav wrap" aria-label="Main navigation"><SpinningTop /><button className="nav-toggle" aria-controls="nav-menu" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Close −' : 'Menu +'}</button><div id="nav-menu" className={`nav-menu ${open ? 'is-open' : ''}`}>{[['projects', 'Projects'], ['about', 'About'], ['experience', 'Experience'], ['leadership', 'Leadership'], ['contact', 'Contact']].map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>{label}</a>)}<External href={resume} className="resume-link">Résumé <Arrow /></External></div></nav></header>;
}
function Hero() {
  const stageRef = useRef(null);
  const sceneRef = useRef(null);

  useEffect(() => {
    const stage = stageRef.current;
    const preference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!stage || !preference) return;
    let frame = 0;

    const update = () => {
      frame = 0;
      const scene = sceneRef.current;
      const bounds = scene.getBoundingClientRect();
      const stageBounds = stage.getBoundingClientRect();
      if (bounds.height <= 0 || bounds.bottom < 0 || bounds.top > window.innerHeight) return;
      const distance = Math.max(1, bounds.height - stageBounds.height);
      const progress = Math.min(1, Math.max(0, (90 - bounds.top) / distance));
      stage.style.setProperty('--scene-progress', progress);
      stage.style.setProperty('--name-y', `${progress * -24}px`);
      stage.style.setProperty('--scene-scale', 1 - progress * 0.055);
      stage.querySelectorAll('.square-scroll').forEach((group, index) => {
        const motions = [[-120, 90, -90], [50, -30, 90], [70, 90, 180], [-150, -80, -180]];
        const [x, y, turn] = motions[index];
        group.setAttribute('transform', `translate(${x * progress} ${y * progress}) rotate(${turn * progress} ${group.dataset.cx} ${group.dataset.cy})`);
      });
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    const configure = () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.cancelAnimationFrame(frame);
      frame = 0;
      stage.style.removeProperty('--scene-progress');
      stage.style.removeProperty('--name-y');
      stage.style.removeProperty('--scene-scale');
      stage.querySelectorAll('.square-scroll').forEach(group => group.removeAttribute('transform'));
      if (!preference.matches) {
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        update();
      }
    };
    configure();
    preference.addEventListener('change', configure);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      preference.removeEventListener('change', configure);
      window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section className="hero wrap" aria-labelledby="hero-title">
      <div className="hero-scroll-scene" ref={sceneRef}>
      <div className="hero-stage" ref={stageRef}>
        <PlayfulSquares />
        <NameLetters />
      </div>
      </div>
      <div className="hero-bottom" data-collapse-piece>
        <div className="hero-intro"><p>Software developer.<br />Computing student in Sydney.</p></div>
        <div className="hero-context">
          <p>I make games and build tools.<br />Previously, I co-led the Sydney Computing Society.</p>
        </div>
      </div>
    </section>
  );
}

function Project({ project, featured = false }) {
  const isProfileLink = project.link === profile.links.github;
  return (
    <article data-collapse-piece className={`project ${featured ? 'project-featured' : 'project-card'}`}>
      <div className="project-body">
        <div className="project-header">
          <h3>
            <External href={project.link} title={isProfileLink ? 'View on Tim’s GitHub profile' : undefined}>
              <span className="project-title-text">{project.title}{isProfileLink && <span className="project-link-note">GitHub</span>}</span>
              <Arrow />
            </External>
          </h3>
          <span className="project-period">{project.period.replaceAll(' to ', ' — ')}</span>
        </div>
        {(project.result || project.context) && (
          <div className="project-sub">
            {project.result && <span className="project-result">{project.result}</span>}
            {project.context && <span className="project-context">{project.context}</span>}
          </div>
        )}
        <p className="project-description">{project.description}</p>
        {project.highlights && (
          <details className="project-details">
            <summary>Behind the build <span aria-hidden="true">+</span></summary>
            <div className="details-content">
              <ul>{project.highlights.map(item => <li key={item}>{item}</li>)}</ul>
            </div>
          </details>
        )}
        <div className="project-footer">
          {project.stack?.length > 0 && (
            <ul className="tag-list" aria-label="Technologies used">
              {project.stack.map(tech => <li key={tech}>{tech}</li>)}
            </ul>
          )}
          {project.actions && (
            <div className="project-actions">
              {project.actions.map(action => (
                <External
                  className="text-link"
                  key={action.href}
                  href={action.href.startsWith('/') ? `${import.meta.env.BASE_URL}${action.href.slice(1)}` : action.href}
                >
                  {action.label} <Arrow />
                </External>
              ))}
            </div>
          )}
        </div>
      </div>
      {featured && (
        <div className="project-stat" aria-label="First place out of 94 teams">
          <span className="stat-caption">SUSQUEHANNA × SYNCS</span>
          <div>01<span>/94</span></div>
          <span className="stat-caption">BOT BATTLE · 2026</span>
        </div>
      )}
    </article>
  );
}
function Work() {
  return (
    <section id="projects" className="work wrap" aria-labelledby="work-title">
      <div className="section-heading" data-collapse-piece>
        <h2 id="work-title">Things I’ve <em>built.</em></h2>
      </div>
      <Project project={projects[0]} featured />
      <div className="projects-grid">
        {projects.slice(1, 3).map(project => <Project key={project.title} project={project} />)}
      </div>
      <details className="project-archive">
        <summary>
          <span className="archive-label-closed">More projects <span className="archive-count">({projects.length - 3})</span></span>
          <span className="archive-label-open">Hide extra projects <span className="archive-count">({projects.length - 3})</span></span>
          <span className="archive-toggle" aria-hidden="true">+</span>
        </summary>
        <div className="projects-grid projects-grid-archive">
          {projects.slice(3).map(project => <Project key={project.title} project={project} />)}
        </div>
      </details>
    </section>
  );
}
function About() {
  const technicalSkills = skills.filter(group => group.label !== 'Beyond code');
  return (
    <section id="about" className="about-section" aria-labelledby="about-title">
      <div className="wrap">
        <div className="about-layout" data-collapse-piece>
          <h2 id="about-title">A bit <em>about me.</em></h2>
          <div className="about-copy">
            <p>I’m Tim, a computing student based in Sydney. I like working on problems where I can see the result: a game character finding its way through a level, a bot choosing its next move, or a tool making someone’s day easier.</p>
            <p>At the University of Sydney, I study Computer Science and Cyber Security. I previously co-led the Sydney Computing Society, with my term ending in September 2026. Outside of study, I help run the Gym Society and play piano.</p>
            <External className="text-link" href={resume}>The full résumé <Arrow /></External>
          </div>
        </div>
        <div className="about-facts" data-collapse-piece>
          <div className="education">
            <span className="small-label">Education</span>
            <h3>{education.school}</h3>
            <p>{education.degree}<br />{education.major}</p>
            <p className="muted">2023 — Expected 2027 · WAM 78.88</p>
          </div>
          <div className="skills">
            <span className="small-label">Technical skills</span>
            {technicalSkills.map(group => (
              <div className="skill-group" key={group.label}>
                <h3>{group.label}</h3>
                <ul className="skill-tags">
                  {group.items.map(item => <li key={item}>{item}</li>)}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
function Experience() {
  return (
    <section id="experience" className="experience-section" aria-labelledby="experience-title">
      <div className="experience wrap">
        <div className="experience-intro" data-collapse-piece>
          <h2 id="experience-title">Team &amp;<br /><em>client work.</em></h2>
        </div>
        <div className="experience-entries">
          {experience.map(item => (
            <article className="experience-row" data-collapse-piece key={item.org}>
              <div className="experience-date">
                <span>{item.role}</span>
                <span>{item.period.replaceAll(' to ', ' — ')}</span>
              </div>
              <h3>{item.link ? <External href={item.link}>{item.org} <Arrow /></External> : item.org}</h3>
              <p className="experience-context">{item.context}</p>
              <ul className="experience-bullets">
                {item.highlights.map(text => <li key={text}>{text}</li>)}
              </ul>
              <ul className="experience-tags" aria-label="Technologies used">
                {item.stack.map(tech => <li key={tech}>{tech}</li>)}
              </ul>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
function Community() {
  return (
    <section id="leadership" className="community-section" aria-labelledby="community-title">
      <div className="community wrap">
        <div className="community-intro" data-collapse-piece>
          <h2 id="community-title">Outside <em>of code.</em></h2>
          <p>I also spend a lot of time running student societies, organising events, and working with sponsors.</p>
        </div>
        <div className="community-grid">
          {leadership.map((org, index) => {
            const hasExtraDetails = org.roles.length > 1 || org.roles[0].highlights.length > 1;
            return (
              <article data-collapse-piece className={`community-row ${index === 0 ? 'community-featured' : ''}`} key={org.org}>
                <div className="community-content">
                  <h3>{org.link ? <External href={org.link}>{org.org} <Arrow /></External> : org.org}</h3>
                  <p className="community-role">
                    {org.roles[0].title}
                    <span> · {org.roles[0].period.replaceAll(' to ', ' — ')}</span>
                  </p>
                  {hasExtraDetails ? (
                    <>
                      <p>{org.roles[0].highlights[0]}</p>
                      <details>
                        <summary>Roles &amp; contributions <span aria-hidden="true">+</span></summary>
                        {org.roles.map((role, roleIndex) => {
                          const items = roleIndex === 0 ? role.highlights.slice(1) : role.highlights;
                          return (
                            <div className="role-block" key={role.title}>
                              <h4>{role.title} <span>{role.period.replaceAll(' to ', ' — ')}</span></h4>
                              {items.length > 0 && <ul>{items.map(text => <li key={text}>{text}</li>)}</ul>}
                            </div>
                          );
                        })}
                      </details>
                    </>
                  ) : (
                    <div className="role-block role-block-inline">
                      <p>{org.roles[0].highlights[0]}</p>
                    </div>
                  )}
                </div>
                {index === 0 && <div className="community-stat"><strong>5,000<span>+</span></strong><span>SYNCS members</span><span>A team of 54 students</span></div>}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function Contact() {
  return (
    <footer id="contact" className="contact">
      <div className="wrap contact-content">
        <div className="contact-top">
          <h2 data-collapse-piece>Get in <TouchWord /></h2>
          <nav className="contact-links" aria-label="Contact and profiles">
            <CopyEmail email={profile.email} />
            <External href={profile.links.github}>GitHub <Arrow /></External>
            <External href={profile.links.linkedin}>LinkedIn <Arrow /></External>
            <External href={resume}>Résumé <Arrow /></External>
          </nav>
        </div>
        <KoiPond />
      </div>
      <FooterLanding />
    </footer>
  );
}

function Site() {
  const { version } = useVersion();
  // PhysicsHero renders its own <section className="hero hero-physics" id="top">.
  // The wrapper therefore drops its own id in that mode, so exactly one element
  // in the document is #top in both modes and no .hero is nested in another.
  // The wrapper element itself never unmounts, so switching back and forth does
  // not remount the page; only PageCollapse is remounted (see key below).
  const physics = version === 'physics';
  // PageCollapse installs on document.getElementById('#top') in a mount-only
  // effect, and #top changes element between the two heroes. Keying it by
  // version remounts it so the effect runs again against the current element.
  return <div {...(physics ? {} : { id: 'top' })}><PageCollapse key={version} /><Terminal /><a className="skip-link" href="#main">Skip to content</a><Navigation /><main id="main">{physics ? <Suspense fallback={null}><PhysicsHero /></Suspense> : <Hero />}<Work /><About /><Experience /><Community /></main><Contact /><StylePanel /></div>;
}

export default function App() { return <PaletteProvider><MotionProvider><VersionProvider><Site /></VersionProvider></MotionProvider></PaletteProvider>; }
