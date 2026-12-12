// Single source of truth for all résumé content.
// Mirrors portfolio-3d-redesign/RESUME_DATA.md (verified 2026-12-12) and DESIGN_SPEC_V2.md §5.
// Do not add titles, metrics, or claims that are not in that file.

export const profile = {
  name: 'Shiwei Ge',
  title: 'Software Engineer',
  team: 'Google Maps Platform',
  location: 'Mountain View, CA',
  email: 'ajie4095@gmail.com',
  website: 'https://shiweigee.com',
  github: 'https://github.com/ShiweiGe1999',
  linkedin: 'https://www.linkedin.com/in/shiwei-ge-3b0260203/',
  avatar: '/img/self.webp',
  eyebrow: 'Google Maps Platform · Mountain View, CA',
  tagline: 'Software for the map, and the cloud behind it.',
  bio: "I'm a software engineer on Google Maps Platform in Mountain View. Before that, I spent nearly three years building front-end experiences for the AWS Lambda Console in Seattle, after an internship on SageMaker Data Wrangler. I hold an MS in Computational Science from Penn, and I still write OpenGL for fun.",
};

/** Hero credential line, split so separators can be styled quieter (spec §4). */
export const credLine: { text: string; quiet?: boolean }[] = [
  { text: 'Software Engineer' },
  { text: ' @ ', quiet: true },
  { text: 'Google Maps Platform' },
  { text: ' · ', quiet: true },
  { text: 'ex-AWS' },
  { text: ' · ', quiet: true },
  { text: 'MS' },
  { text: ' @ ', quiet: true },
  { text: 'UPenn' },
];

export type StationId = 'overview' | 'I1' | 'I2' | 'I2sat' | 'I3';

export interface Experience {
  id: string; // DOM id, also the anchor target
  station: StationId;
  title: string;
  org: string;
  team?: string;
  /** Second line with its own dates (UPenn TA). */
  subline?: { text: string; dates: string };
  meta: string; // dates · duration · location (mono)
  highlight?: string;
  tags: string[];
  /** Extra match keys for the Tech Stack cross-reference (never displayed). */
  keys?: string[];
  current?: boolean;
}

/** Reverse order by weight and end date (spec §5.2). */
export const experiences: Experience[] = [
  {
    id: 'exp-google',
    station: 'I1',
    title: 'Software Engineer',
    org: 'Google',
    team: 'Google Maps Platform',
    meta: 'FEB 2026 — PRESENT · MOUNTAIN VIEW, CA · HYBRID',
    highlight: 'Building scalable geospatial and web platform experiences on Google Maps Platform.',
    tags: ['Google Maps Platform'],
    current: true,
  },
  {
    id: 'exp-aws-lambda',
    station: 'I2',
    title: 'Front-end Software Engineer',
    org: 'Amazon Web Services',
    team: 'AWS Lambda Console',
    meta: 'JUL 2023 — FEB 2026 · 2 YRS 8 MOS · SEATTLE, WA',
    highlight: 'Web development, AWS CDK, and cloud services integration for the AWS Lambda Console.',
    tags: ['TypeScript', 'AWS CDK', 'Infrastructure', 'Web Development', 'Linux'],
    keys: ['AWS', 'Lambda Console'],
  },
  {
    id: 'exp-upenn',
    station: 'I3',
    title: 'MS in Computational Science',
    org: 'University of Pennsylvania',
    subline: {
      text: 'Teaching Assistant · CIS 350 Software Engineering · CIS 557 Programming for Web',
      dates: 'JAN 2022 — MAY 2023',
    },
    meta: 'SEP 2021 — MAY 2023 · PHILADELPHIA, PA',
    tags: ['C++', 'Node.js', 'Python'],
  },
  {
    id: 'exp-aws-intern',
    station: 'I2sat',
    title: 'Front-end Software Engineer Intern',
    org: 'Amazon Web Services',
    team: 'AWS SageMaker Data Wrangler',
    meta: 'MAY 2022 — AUG 2022 · 4 MOS · SEATTLE, WA',
    tags: ['TypeScript', 'PySpark', 'Python'],
    keys: ['AWS', 'SageMaker Data Wrangler'],
  },
];

export const earlier: { degree: string; school: string; meta: string }[] = [
  {
    degree: 'BS, Mechanical Engineering',
    school: 'Florida Institute of Technology',
    meta: 'SEP 2019 — MAY 2021 · MELBOURNE, FL',
  },
  {
    degree: 'Energy and Power (earlier studies, transfer)',
    school: 'Wuhan Institute of Technology',
    meta: '2017 — 2019 · WUHAN, CHINA',
  },
];

export interface Project {
  id: string;
  title: string;
  summary: string;
  tags: string[];
  url: string;
  linkLabel: string;
  image?: string;
}

export const projects: Project[] = [
  {
    id: 'crypto',
    title: 'Predictive Analysis of Cryptocurrency Trading',
    summary:
      'Processed 32 GB of Binance historical data on cloud with Apache Spark and Amazon S3; evaluated Random Forest, Linear Regression, ANN, and XGBoost models to predict 5-minute profit windows (90% accuracy with XGBoost).',
    tags: ['Python', 'Apache Spark', 'XGBoost', 'AWS S3', 'Machine Learning'],
    url: 'https://github.com/ShiweiGe1999/Exploration-and-Predictive-Analysis-of-Cryptocurrency-Trading-with-Binance-History-Data',
    linkLabel: 'View on GitHub',
    image: '/img/crypto.webp',
  },
  {
    id: 'talker',
    title: 'Talker — Full-Stack Social Network',
    summary:
      'MERN stack social networking app built end-to-end with real-time Socket.io media messaging, group and private chat, friend requests, and feed posts.',
    tags: ['React', 'Node.js', 'Express', 'MongoDB', 'Socket.io'],
    url: 'https://github.com/ShiweiGe1999/Talker',
    linkLabel: 'View on GitHub',
    image: '/img/socialnetworking.webp',
  },
  {
    id: 'chamber',
    title: 'Programmable Environmental Chamber',
    summary:
      'Year-long interdisciplinary CS/EE/ME capstone by an 8-person team: a physical environmental chamber built from scratch, with a web backend linked to Arduino controlling humidity, temperature, fan speed, and RGB lighting.',
    tags: ['Full-Stack Web', 'Arduino', 'Hardware Integration'],
    url: 'https://www.floridatechvirtualshowroom.com/environment-chamber',
    linkLabel: 'View showcase',
    image: '/img/chamber.webp',
  },
  {
    id: 'cartrader',
    title: 'Car Trader Marketplace',
    summary: 'TypeScript and Next.js automotive trading web application for listing, searching, and browsing vehicles.',
    tags: ['TypeScript', 'Next.js', 'React'],
    url: 'https://github.com/ShiweiGe1999/cartrader',
    linkLabel: 'View on GitHub',
    image: '/img/cartrader.webp',
  },
  {
    id: 'opengl',
    title: 'OpenGLforFun & Music Recommendation',
    summary:
      'OpenGLforFun, a set of C++ graphics experiments, and RecommendationMusic, an ML-powered music recommendation system written in TypeScript.',
    tags: ['C++', 'OpenGL', 'TypeScript', 'Machine Learning'],
    url: 'https://github.com/ShiweiGe1999/OpenGLforFun',
    linkLabel: 'View on GitHub',
  },
  {
    id: 'apa7',
    title: 'APA 7th Edition LaTeX Template & Tooling',
    summary:
      'An open-source APA 7th Edition LaTeX template, plus small developer tools: teleprompter (TypeScript) and QuizeAssist (JavaScript).',
    tags: ['LaTeX', 'TypeScript', 'JavaScript'],
    url: 'https://github.com/ShiweiGe1999/apa7-latex-template',
    linkLabel: 'View on GitHub',
  },
];

export interface Skill {
  label: string;
  /** Tags/keys on experiences and projects that count as using this skill. */
  match: string[];
}

export interface SkillGroup {
  title: string;
  skills: Skill[];
}

export const skillGroups: SkillGroup[] = [
  {
    title: 'Languages',
    skills: [
      { label: 'TypeScript', match: ['TypeScript'] },
      { label: 'JavaScript', match: ['JavaScript'] },
      { label: 'Python', match: ['Python', 'PySpark'] },
      { label: 'C++', match: ['C++'] },
      { label: 'Java', match: [] },
      { label: 'C', match: [] },
      { label: 'CSS/HTML', match: [] },
      { label: 'Lua', match: [] },
    ],
  },
  {
    title: 'Web & Frontend',
    skills: [
      { label: 'React', match: ['React'] },
      { label: 'Next.js', match: ['Next.js'] },
      { label: 'Node.js', match: ['Node.js'] },
      { label: 'Express.js', match: ['Express'] },
      { label: 'Tailwind CSS', match: [] },
      { label: 'GraphQL', match: [] },
      { label: 'OpenGL / WebGL', match: ['OpenGL'] },
    ],
  },
  {
    title: 'Cloud & Systems',
    skills: [
      { label: 'Google Maps Platform', match: ['Google Maps Platform'] },
      { label: 'AWS (Lambda Console, SageMaker Data Wrangler, CDK, S3)', match: ['AWS', 'AWS CDK', 'AWS S3'] },
      { label: 'Docker', match: [] },
      { label: 'Linux', match: ['Linux'] },
    ],
  },
  {
    title: 'Data & ML',
    skills: [
      { label: 'Apache Spark / PySpark', match: ['Apache Spark', 'PySpark'] },
      { label: 'Machine Learning', match: ['Machine Learning', 'XGBoost'] },
      { label: 'PostgreSQL', match: [] },
      { label: 'MongoDB', match: ['MongoDB'] },
      { label: 'SQLite', match: [] },
      { label: 'MATLAB', match: [] },
    ],
  },
];

export interface SkillUsage {
  experiences: Experience[];
  projects: Project[];
}

/** Computed from the data above, never invented. */
export function skillUsage(skill: Skill): SkillUsage {
  const hit = (list: string[]) => list.some((t) => skill.match.includes(t));
  return {
    experiences: experiences.filter((e) => hit([...e.tags, ...(e.keys ?? [])])),
    projects: projects.filter((p) => hit(p.tags)),
  };
}

export function experienceShortName(e: Experience): string {
  return e.team ?? e.org;
}
