import { SITE } from "./site";

// Person details used in JSON-LD on every page.
export const person = {
  "@type": "Person",
  "@id": `${SITE}/#person`,
  name: "Amegh",
  alternateName: ["Amegh T S", "Amegh TS", "ameghts", "amegh-ts"],
  url: `${SITE}/`,
  image: `${SITE}/amegh-ts.webp`,
  jobTitle: "Full-Stack Developer",
  description:
    "Full-stack developer in Kozhikode, Kerala, building booking, payment and admin systems with Next.js and Node.js.",
  worksFor: { "@type": "Organization", name: "Oppam", url: "https://oppam.com" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "University of Calicut" },
  address: { "@type": "PostalAddress", addressLocality: "Kozhikode", addressRegion: "Kerala", addressCountry: "IN" },
  email: "mailto:hey@amegh.me",
  knowsAbout: ["Next.js", "React", "TypeScript", "Node.js", "Express", "PostgreSQL", "MongoDB", "Redis", "Stripe", "Razorpay", "n8n"],
  sameAs: [
    "https://www.linkedin.com/in/amegh-ts/",
    "https://github.com/amegh-ts",
    "https://x.com/amegh_t",
    "https://www.instagram.com/_._amegh/",
    "https://peerlist.io/ameghts",
    "https://dev.to/ameghts",
    "https://hashnode.com/@ameghts",
  ],
};
