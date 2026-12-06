/**
 * A handful of memories to start the demo with. Each is the shape recall stores:
 * an id, when it was written, its tags and the text. The demo keeps these in memory
 * (a real server writes one Markdown file per memory) and runs recall's own ranking
 * engine over them, so search behaves exactly as it would against a real notes folder.
 */
export const SAMPLE = [
  { id: "20261101T090000Z-a1b2", created: "2026-11-01T09:00:00Z", tags: ["preferences"], text: "I prefer TypeScript over plain JavaScript, and I deploy sites on Cloudflare Pages." },
  { id: "20261104T140000Z-c3d4", created: "2026-11-04T14:00:00Z", tags: ["project", "orchard"], text: "Orchard's refund policy: customers can request a refund within thirty days of delivery." },
  { id: "20261108T100000Z-e5f6", created: "2026-11-08T10:00:00Z", tags: ["team"], text: "The weekly standup is Mondays at 9am; Dana runs it when I'm away." },
  { id: "20261112T160000Z-g7h8", created: "2026-11-12T16:00:00Z", tags: ["project", "orchard", "decision"], text: "We decided to move checkout to Stripe payment intents instead of charges, for better 3-D Secure support." },
  { id: "20261115T113000Z-i9j0", created: "2026-11-15T11:30:00Z", tags: ["ops"], text: "The production deploy key rotates every ninety days; the next rotation is due in February." },
  { id: "20261120T084500Z-k1l2", created: "2026-11-20T08:45:00Z", tags: ["preferences", "writing"], text: "When writing for me, keep it plain and direct. No em dashes, no filler, lead with the point." },
  { id: "20261125T173000Z-m3n4", created: "2026-11-25T17:30:00Z", tags: ["project", "orchard"], text: "International orders are sometimes held by customs; tracking is emailed once the label prints." },
  { id: "20261130T120000Z-o5p6", created: "2026-11-30T12:00:00Z", tags: ["contact"], text: "My public work email is bye@privateparty.cc. Reach me there for anything about the track days." },
];
