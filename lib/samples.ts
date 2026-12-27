/**
 * BriefReady — Sample project requests for quick testing & judge walkthroughs (K1a)
 * Owner: Keshav Bhandari (Frontend Lead)
 */

export interface SampleRequest {
  id: string;
  label: string;
  description: string;
  text: string;
}

/**
 * Primary sample matches QA Fixtures T4 & T6 and Keshav's K2a acceptance test:
 * "modern" / "quickly" flagged Unclear (amber); unstated pages/deadline Missing ("To be confirmed").
 */
export const PRIMARY_SAMPLE: SampleRequest = {
  id: "vague-core",
  label: "Try sample request",
  description: "Short vague request — modern & quickly flagged Unclear, missing fields stay To be confirmed",
  text: "Build a modern website quickly.",
};

export const EXTRA_SAMPLES: SampleRequest[] = [
  {
    id: "duplicate-quote",
    label: "5-page site (duplicate quote)",
    description: "SH1 specimen request where 'contact form' appears twice",
    text: "Hi, please build a modern website quickly. Just a simple 5-page site with a contact form. Please include the contact form on every page.",
  },
  {
    id: "whatsapp-messy",
    label: "Messy WhatsApp note",
    description: "T3a fixture with timestamps, curly quotes, extra spaces, and vague terms",
    text: [
      "[10:02 am, 18/12/2026] Priya (Client): Hey!!   Hope u r doing well 😊",
      "[10:04 am, 18/12/2026] Priya (Client): So we’re finally launching our “Artisan Roasters” cafe site next month and need a  modern   website.",
      "[10:05 am, 18/12/2026] Priya (Client): Nothing too heavy—just something  simple,   clean, and premium that loads fast.",
      "[10:07 am, 18/12/2026] Priya (Client): Definitely need a Home page,   Menu page,   and a Contact  form   with Google Maps embed.",
      "[10:12 am, 18/12/2026] Priya (Client): I’ll send our logo and photos next week,   text copy isn’t written yet.",
      "[10:15 am, 18/12/2026] Priya (Client): Aiming to go live ASAP before our grand opening. Let me know what u need!",
    ].join("\n"),
  },
  {
    id: "zero-gap",
    label: "Clear request",
    description: "Detailed request demonstrating concrete details",
    text: "We need a 5-page marketing website (Home, About, Services, Case Studies, Contact) with a contact form and newsletter signup form. All 5 pages must be mobile-responsive and deployed to Vercel. Our marketing lead Priya Sharma will provide all final text copy and brand images by 10 June 2026. Target launch deadline is 30 June 2026. Definition of done: all 5 pages live on our custom domain with working form submissions tested.",
  },
];

export const SAMPLE_WHATSAPP_TXT_EXPORT = [
  "[10:02 am, 26/12/2026] Priya (Client): Hey! Finally locking scope for the Artisan Roasters cafe site.",
  "[10:04 am, 26/12/2026] Priya (Client): We need 4 pages: Home, Menu, About, and Contact with Google Maps embed.",
  "[10:06 am, 26/12/2026] Priya (Client): Let's keep online ordering out of v1 for now.",
  "[10:09 am, 26/12/2026] Priya (Client): Launch deadline is 20 July 2026. I will send logo and photos next week.",
].join("\n");

export const SAMPLE_SCOPE_ADDITION_REPLY =
  "Hey, quick update before we launch — can we also add online ordering and a weekly blog section?";
