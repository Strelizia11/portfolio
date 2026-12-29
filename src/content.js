// Projects shown in Work, taken from the resume and GitHub. Images live in public/projects/.

// Put the PDF in public/ and set this to '/resume.pdf'; the button stays hidden while empty.
export const RESUME_URL = '/salazar_jhomar_resume.pdf';
const GH = 'https://github.com/Strelizia11/';
export const PROJECTS = [
  {
    title: 'LAN Solar',
    blurb: 'Website and admin panel for a solar and CCTV installer: live price estimators, a quotation editor with PDF export, inquiry tracking, and project galleries with photo uploads.',
    image: '/projects/lansolar.webp',
    tags: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Drizzle', 'Neon Postgres'],
    live: 'https://lan-solar.com',
    code: GH + 'lan-solar',
  },
  {
    title: 'UdD SAGE Website',
    blurb: 'Information hub for the Universidad de Dagupan scholars\u2019 association: 9 public sections, an admin workspace for drafts, uploads and publishing, and row-level security with expiring download links.',
    image: '/projects/sage.webp',
    tags: ['React', 'TypeScript', 'Supabase', 'PostgreSQL', 'Vercel'],
    live: 'https://sage-website-nine.vercel.app',
    code: GH + 'sageWebsite',
  },
  {
    title: 'Orcha',
    blurb: 'Event, reservation and attendance platform. I led it and wrote about 75% of the API, offline QR check-in with sync, 6 security controls, and scheduled email through Brevo and cron.',
    image: '/projects/orcha.webp',
    tags: ['PHP', 'MySQL', 'Tailwind CSS', 'Google OAuth', 'REST API'],
    live: 'https://orcha.infinityfree.io/login',
    code: GH + 'Orcha',
  },
  {
    title: 'DOC.tify',
    blurb: 'MERN appointment booking for patients and doctors, with role-aware home views and colour-coded status badges. Frontend on Vercel, API on Render.',
    image: '/projects/doctify.webp',
    tags: ['MongoDB', 'Express', 'React', 'Node.js'],
    live: 'https://doc-book-nine.vercel.app',
    code: GH + 'DocBook',
  },
  {
    title: 'VEB Productivity App',
    blurb: 'Android app that brings notes, checklists, budgeting and a calendar into one place, built with MVVM, Room persistence and exact-alarm reminders.',
    image: '/projects/veb.webp',
    tags: ['Java', 'Android', 'Room', 'MVVM'],
    live: '',
    code: GH + 'VEB-s-APP',
  },
  {
    title: 'Camera Rental Reservations',
    blurb: 'Rental and reservation site for cameras, lenses and gimbals: a searchable equipment catalogue with categories, daily rates, and a page for your reservations.',
    image: '/projects/camera.webp',
    tags: ['JavaScript'],
    live: '',
    code: GH + 'camera-rental-reservation-system',
  },
  {
    title: 'Silhouette',
    blurb: 'Game jam entry: a 2D psychological horror where grief takes the shape of a house. Find what the presence asks for, face what was buried, and get out before the clock runs down.',
    image: '/projects/silhouette.webp',
    tags: ['Godot', 'GDScript', 'Game jam'],
    live: 'https://rlrken.itch.io/silhouette',
    code: '',
  },
  {
    title: 'Flicker',
    blurb: 'Game jam entry: a short 2D horror test in an unstable room. Some instructions save you and some end you, and you have seconds to tell which.',
    image: '/projects/flicker.webp',
    tags: ['Python', 'Pygame', 'Game jam'],
    live: 'https://rlrken.itch.io/flicker',
    code: '',
  },
];
