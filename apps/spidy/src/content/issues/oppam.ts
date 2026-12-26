import type {Issue} from './types';

export const oppam: Issue = {
  id: 'oppam',
  number: 1,
  name: 'Oppam',
  cover: {
    series: 'The counselling platform',
    date: 'Dec 2025 to now',
    price: 'Price: paid in full',
    tagline: 'A booking isn’t done until it’s paid for',
    blurb: 'Payments! Timezones! Payroll!',
  },
  pages: [
    {
      title: 'Two sides, one platform',
      caps: [
        'Oppam: clients find a counsellor, book a session and pay online.',
        'Behind it, the team runs the business from an admin panel. I joined in December 2025.',
      ],
      says: ['I work both sides.'],
      items: ['Find', 'Book', 'Pay'],
    },
    {
      title: 'The money trail',
      caps: ['Mistakes cost the most here. I built payments and pricing end to end.'],
      says: ['Two gateways. One payment flow.'],
      items: ['Stripe', 'Razorpay', 'Wallet', 'Coupons', 'Country pricing', 'Invoicing'],
      noise: 'Ka-ching!',
    },
    {
      title: 'The team’s side',
      caps: ['The team works here every day, so it gets the same care as the client side.'],
      says: ['Each role sees only what it should.'],
      items: ['Onboarding', 'Payroll', 'Leave', 'Holidays', 'Role-based permissions', 'Key screens redesigned'],
      noise: 'Click!',
    },
    {
      title: 'What time is it?',
      caps: [
        'Bookings and reminders only work if every part agrees on the time.',
        'I led a platform-wide audit of dates and times, and fixed the booking and reminder bugs it turned up.',
      ],
      says: ['Everybody, check your clocks!'],
      items: ['Booking', 'Reminder', 'Server'],
      noise: 'Tick! Tock!',
    },
    {
      title: 'Not by eye',
      caps: [
        'Payment and booking changes are risky to ship by eye.',
        'Now the critical flows are checked automatically.',
      ],
      says: ['Let the machine click it.'],
      items: ['Vitest', 'Playwright', 'Booking', 'Payment'],
      noise: 'Passed!',
    },
    {
      title: 'The utility belt',
      caps: ['End of issue. The work goes on.'],
      says: ['See you on the next roof.'],
      items: [
        'Frontend: Next.js, React Query, Tailwind CSS',
        'Backend: Node.js, Express, Socket.IO',
        'Data: PostgreSQL, Sequelize',
        'Cloud: AWS S3, SES, Scheduler',
        'Payments: Stripe, Razorpay',
        'Testing: Vitest, Playwright',
      ],
    },
  ],
  links: [{label: 'Visit oppam.com', href: 'https://oppam.com'}],
  plain: 'https://amegh.me/work/oppam',
};
