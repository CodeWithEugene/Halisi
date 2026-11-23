// Single source of truth for site-wide facts (also feeds JSON-LD, so AI engines see one consistent entity).
export const SITE = {
  name: "Halisi",
  url: "https://halisi.codewitheugene.top",
  appUrl: "/app",
  tagline: "Own U.S. stocks from anywhere, at the real price, with proof.",
  email: "eugenegabriel.ke@gmail.com",
  phone: "+254 746 152 008",
  phoneHref: "tel:+254746152008",
  whatsapp: "https://wa.me/254746152008",
  builder: "Eugene Mutembei",
  city: "Nairobi, Kenya",
  disclaimer:
    "Halisi is a prototype built for the True Markets Call for Builders. It is not a licensed investment service. Tokenized stocks are not shares and are not covered by Kenyan investor-protection rules. Prices can go down as well as up. Nothing here is financial advice.",
} as const;

export const NAV = [
  { href: "/", label: "Home" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/real-price", label: "Real price" },
  { href: "/security", label: "Security" },
  { href: "/mshauri", label: "Mshauri AI" },
  { href: "/developers", label: "Developers" },
  { href: "/agents", label: "AI agents" },
  { href: "/learn", label: "Learn" },
] as const;

export const FOOTER = [
  { title: "Product", links: [["How it works", "/how-it-works"], ["Real-Price Check", "/real-price"], ["Mshauri AI", "/mshauri"], ["Add money", "/add-money"], ["Fees and limits", "/pricing"], ["Get Halisi", "/download"]] },
  { title: "Build", links: [["Developers", "/developers"], ["API reference", "/developers#endpoints"], ["AI agents and MCP", "/agents"], ["llms.txt", "/llms.txt"]] },
  { title: "Learn", links: [["What is a tokenized stock?", "/learn/what-is-a-tokenized-stock"], ["Buy U.S. stocks from Kenya", "/learn/buy-us-stocks-from-kenya"], ["Price-gap report", "/learn/tokenized-stock-price-gaps"], ["FAQ", "/faq"]] },
  { title: "Company", links: [["About", "/about"], ["Security", "/security"], ["Privacy policy", "/legal/privacy"], ["Risk disclosure", "/legal/risk"], ["Kiswahili", "/sw"]] },
] as const;

export const orgJsonLd = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: SITE.name,
  url: SITE.url,
  logo: `${SITE.url}/brand/halisi-mark.svg`,
  description: SITE.tagline,
  founder: { "@type": "Person", name: SITE.builder },
  address: { "@type": "PostalAddress", addressLocality: "Nairobi", addressCountry: "KE" },
  contactPoint: { "@type": "ContactPoint", email: SITE.email, telephone: "+254746152008", contactType: "customer support", availableLanguage: ["en", "sw"] },
};
