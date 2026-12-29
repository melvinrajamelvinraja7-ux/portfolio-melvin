import profilePhoto from '../../profile image/MELVIN RAJA.png';

export const defaultPortfolio = {
  profile: {
    name: 'MELVIN RAJA K',
    title: 'Creative Developer · 2nd Year College Student',
    introduction: 'I’m a second-year college student learning to turn thoughtful ideas into expressive, useful digital experiences.',
    statements: [],
    image: profilePhoto,
    email: 'hello@melvinraja.dev',
    socials: { github: '', linkedin: '', instagram: '' },
  },
  about: {
    description: 'Curious by nature and always building. I’m exploring the space where clean interfaces, motion and technology meet—one considered project at a time.',
    education: 'Second-year college student · Currently exploring computer science and web development',
    background: 'My journey started with curiosity about how the web works. Now I’m learning by making, refining and sharing small ideas with care.',
    interests: ['Creative coding', 'Interface design', '3D exploration', 'Photography'],
    contentBlocks: [],
  },
  skills: [
    { id: 'skill-html', name: 'HTML', category: 'Frontend', order: 1 },
    { id: 'skill-css', name: 'CSS', category: 'Frontend', order: 2 },
    { id: 'skill-js', name: 'JavaScript', category: 'Languages', order: 3 },
    { id: 'skill-react', name: 'React', category: 'Frontend', order: 4 },
    { id: 'skill-git', name: 'Git & GitHub', category: 'Tools', order: 5 },
    { id: 'skill-figma', name: 'Figma', category: 'Tools', order: 6 },
  ],
  projects: [
    { id: 'project-01', title: 'Digital Portfolio', description: 'A considered home for experiments, early ideas and the work I’m proud to share.', technologies: ['React', 'CSS', 'Motion'], category: 'Web', image: '', github: '', demo: '', featured: true, published: true },
    { id: 'project-02', title: 'Campus Connect', description: 'A student-first concept for bringing campus updates and useful links into one clear place.', technologies: ['JavaScript', 'UI Design'], category: 'Concept', image: '', github: '', demo: '', featured: true, published: true },
    { id: 'project-03', title: 'Motion Studies', description: 'A collection of small interaction studies exploring rhythm, space and responsive movement.', technologies: ['CSS', 'Framer Motion'], category: 'Experiments', image: '', github: '', demo: '', featured: true, published: true },
  ],
  settings: { theme: 'dark' },
};
