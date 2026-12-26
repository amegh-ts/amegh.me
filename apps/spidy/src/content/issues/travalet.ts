import type {Issue} from './types';

export const travalet: Issue = {
  id: 'travalet',
  number: 3,
  name: 'Club Travalet',
  cover: {
    series: 'Travel booking, Aluva',
    date: 'Jun 2024 to Dec 2025',
    price: 'Price: one window seat',
    tagline: 'From building pages to owning the frontend',
    blurb: 'Eighteen months on the road!',
  },
  pages: [
    {
      title: 'Trips, sold online',
      caps: ['Club Travalet sells travel online.', 'I joined in June 2024 as a Web Developer.'],
      says: ['Where to?'],
      items: ['Tour packages', 'Memberships', 'Hotel stays', 'Custom holidays'],
    },
    {
      title: 'Find it, book it',
      caps: ['I started with responsive pages in Next.js and Tailwind CSS.', 'Then I owned the whole frontend.'],
      says: ['The whole path is mine to mind.'],
      items: ['Find a package', 'Book it'],
      noise: 'Vroom!',
    },
    {
      title: 'Found on Google',
      caps: [
        'A package page only works if search engines can read it.',
        'SEO was part of the frontend, not an afterthought.',
      ],
      says: ['Complete HTML, coming up!'],
      items: ['Server-side rendering', 'Page metadata', 'Schema markup', 'Sitemaps'],
      noise: 'Ding!',
    },
    {
      title: 'Six months in',
      caps: ['Within six months I was promoted.', 'The frontend and its SEO became mine to run.'],
      says: ['Up we go!'],
      items: ['Web Developer', 'Software Developer'],
      noise: 'Level up!',
    },
    {
      title: 'Packed in the bag',
      caps: ['I stayed until December 2025, then moved to Oppam.'],
      says: ['Travel light.'],
      items: ['Next.js', 'Tailwind CSS', 'Server-side rendering', 'Metadata', 'Schema markup', 'Sitemaps'],
      noise: 'Zip!',
    },
    {
      title: 'Boarding now',
      caps: ['End of issue. The portal is open.'],
      says: ['Bon voyage!'],
      items: ['Passenger: you', 'To: clubtravalet.com', 'Gate: the link below'],
    },
  ],
  links: [{label: 'Visit clubtravalet.com', href: 'https://www.clubtravalet.com/'}],
  plain: 'https://amegh.me/work/club-travalet',
};
