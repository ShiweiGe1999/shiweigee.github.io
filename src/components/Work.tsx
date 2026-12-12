import type { Project } from '../data/resume';
import { projects, skillGroups } from '../data/resume';
import { useScene } from '../lib/store';
import { useReveal } from '../hooks/useReveal';

function TypeTile({ project }: { project: Project }) {
  return (
    <div className="relative flex h-full w-full flex-col justify-end overflow-hidden bg-obsidian p-6" aria-hidden="true">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 400 250" preserveAspectRatio="none">
        <path d="M-20 230 Q 200 -60 420 200" fill="none" stroke="#7DD3FC" strokeOpacity="0.45" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle cx="200" cy="85" r="2.5" fill="#F5F5F7" fillOpacity="0.7" />
      </svg>
      <div className="relative font-mono text-[13px] leading-relaxed text-ink-tertiary">
        {project.tags.map((t) => (
          <div key={t}>{t}</div>
        ))}
      </div>
    </div>
  );
}

function ProjectCard({ project, variant, hitTags }: { project: Project; variant: 'feature' | 'tall' | 'standard' | 'wide'; hitTags: string[] }) {
  const { ref, reveal } = useReveal<HTMLElement>();
  const media =
    variant === 'tall' ? 'aspect-[16/10] md:aspect-auto md:flex-1 md:min-h-[260px]' : variant === 'wide' ? 'aspect-[16/10] md:aspect-auto md:h-full' : 'aspect-[16/10]';
  const titleId = `project-${project.id}`;

  return (
    <article
      ref={ref}
      aria-labelledby={titleId}
      className={`${reveal} group glass relative flex overflow-hidden transition-[transform,border-color] duration-300 ease-standard hover:-translate-y-1 hover:border-[var(--glass-border-hover)] focus-within:border-[var(--glass-border-hover)] ${
        variant === 'wide' ? 'flex-col md:grid md:grid-cols-12' : 'flex-col'
      }`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 z-10 h-px origin-left scale-x-0 bg-accent transition-transform duration-500 ease-standard group-hover:scale-x-100"
      />
      <div className={`relative overflow-hidden ${media} ${variant === 'wide' ? 'md:col-span-5' : ''}`}>
        {project.image ? (
          <>
            <img
              src={project.image}
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-standard [filter:saturate(0.85)_brightness(0.9)] group-hover:scale-[1.03]"
            />
            <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-raised to-transparent" />
          </>
        ) : (
          <TypeTile project={project} />
        )}
      </div>
      <div className={`flex flex-col p-6 md:p-7 ${variant === 'wide' ? 'md:col-span-7 md:justify-center' : 'flex-1'}`}>
        <h3 id={titleId} className="title text-ink-primary">
          {project.title}
        </h3>
        <p className="mt-3 text-ink-secondary">{project.summary}</p>
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Stack">
          {project.tags.map((t) => (
            <li key={t} className="tag" data-hit={hitTags.includes(t) ? 'true' : undefined}>
              {t}
            </li>
          ))}
        </ul>
        <a
          href={project.url}
          target="_blank"
          rel="noreferrer"
          className="link-underline mt-6 inline-flex min-h-[44px] items-center self-start text-[15px] font-medium text-accent"
          aria-label={`${project.linkLabel}: ${project.title}`}
        >
          {project.linkLabel} →
        </a>
      </div>
    </article>
  );
}

export function Work() {
  const header = useReveal<HTMLDivElement>();
  const label = useScene((s) => s.highlightLabel);
  const highlightProjects = useScene((s) => s.highlightProjects);
  // Tags on a highlighted project that belong to the selected skill are lit in the current accent.
  const hitFor = (p: Project) => (label && highlightProjects.includes(p.id) ? skillTagsFor(label, p) : []);

  const [feature, tall, ...rest] = projects;
  const standard = rest.slice(0, 3);
  const wide = rest[3];

  return (
    <section id="work" aria-labelledby="work-title" className="pointer-events-auto relative section-pad">
      <div className="container-page">
        <div ref={header.ref} className={`${header.reveal} max-w-[640px]`}>
          <p className="eyebrow text-ink-tertiary">02 · Selected Work</p>
          <h2 id="work-title" className="display-l mt-4">
            Selected work.
          </h2>
          <p className="body-l mt-4 text-ink-secondary">Things I've built, from cloud data pipelines to a chamber with real fans in it.</p>
        </div>

        <div className="mt-16 grid grid-cols-1 gap-6 md:grid-cols-12">
          <div className="md:col-span-8">
            <ProjectCard project={feature} variant="feature" hitTags={hitFor(feature)} />
          </div>
          <div className="flex md:col-span-4 [&>article]:w-full">
            <ProjectCard project={tall} variant="tall" hitTags={hitFor(tall)} />
          </div>
          {standard.map((p) => (
            <div key={p.id} className="flex md:col-span-4 [&>article]:w-full">
              <ProjectCard project={p} variant="standard" hitTags={hitFor(p)} />
            </div>
          ))}
          {wide && (
            <div className="md:col-span-12">
              <ProjectCard project={wide} variant="wide" hitTags={hitFor(wide)} />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function skillTagsFor(label: string, p: Project): string[] {
  for (const g of skillGroups) {
    const s = g.skills.find((x) => x.label === label);
    if (s) return p.tags.filter((t) => s.match.includes(t));
  }
  return [];
}
