import { z } from "zod";

/**
 * Everything a client can change about their site without touching code.
 * Stored as JSON per tenant; parsed with defaults so older rows keep working
 * when new fields are added.
 */
export const settingsSchema = z.object({
  brand: z
    .object({
      name: z.string().default("Manshree Foods & Events"),
      shortName: z.string().default("Manshree"),
      tagline: z.string().default("You Choose. We Cook. We Deliver."),
      taglineNe: z.string().default("स्वाद, आत्मीयता र परम्पराको संगम"),
      description: z
        .string()
        .default(
          "Authentic Newari and Nepali home-style food, cooked fresh in Pokhara. Daily meals, festival specials, pre-orders, doorstep delivery and catering for parties and events.",
        ),
      logoUrl: z.string().default(""),
      colors: z
        .object({
          primary: z.string().default("#7a1f1f"),
          accent: z.string().default("#b8873a"),
          background: z.string().default("#fbf5ea"),
        })
        .default({ primary: "#7a1f1f", accent: "#b8873a", background: "#fbf5ea" }),
    })
    .prefault({}),
  contact: z
    .object({
      phones: z.array(z.string()).default(["9856049945", "9856088100"]),
      whatsapp: z.string().default("9779856049945"),
      email: z.string().default(""),
      address: z.string().default("Pokhara, Kaski"),
      city: z.string().default("Pokhara"),
      region: z.string().default("Gandaki"),
      country: z.string().default("NP"),
      mapUrl: z.string().default("https://maps.google.com/?q=Pokhara"),
      latitude: z.number().default(28.2096),
      longitude: z.number().default(83.9856),
    })
    .prefault({}),
  hours: z
    .array(z.object({ days: z.string(), open: z.string(), close: z.string() }))
    .default([{ days: "Every day", open: "08:00", close: "20:00" }]),
  social: z
    .object({
      tiktok: z.string().default("https://www.tiktok.com/@manshree12"),
      instagram: z.string().default(""),
      facebook: z.string().default(""),
    })
    .prefault({}),
  ordering: z
    .object({
      acceptingOrders: z.boolean().default(true),
      minOrder: z.number().int().default(0),
      /** Same-day orders must be placed before this time (24h, Nepal time). */
      sameDayCutoff: z.string().default("16:00"),
      leadTimeMinutes: z.number().int().default(90),
      maxDaysAhead: z.number().int().default(14),
      slotStart: z.string().default("09:00"),
      slotEnd: z.string().default("20:00"),
      slotMinutes: z.number().int().default(60),
      pickupEnabled: z.boolean().default(true),
      codEnabled: z.boolean().default(true),
      khaltiEnabled: z.boolean().default(true),
      esewaEnabled: z.boolean().default(true),
      notice: z.string().default(""),
      /** Reasons staff pick from when cancelling an order (they can also type their own). */
      cancelReasons: z
        .array(z.string())
        .default([
          "Item sold out",
          "Kitchen too busy for this time",
          "Outside our delivery area",
          "Could not reach the customer",
          "Customer asked to cancel",
          "Payment not completed",
        ]),
    })
    .prefault({}),
  home: z
    .object({
      heroEyebrow: z.string().default("Authentic Newari food · Pokhara"),
      heroTitle: z.string().default("Authentic Newari flavours, cooked to order and delivered warm."),
      heroSubtitle: z
        .string()
        .default(
          "Choila, Haluwa Swari, Sel Roti and festival favourites, made the traditional way in small batches. Order for today, pre-order for your celebration, or let us cater your event.",
        ),
      heroImage: z.string().default(""),
      stats: z
        .array(z.object({ value: z.string(), label: z.string() }))
        .default([
          { value: "77K+", label: "views on our Haluwa Swari" },
          { value: "100%", label: "homemade, small batches" },
          { value: "Same day", label: "delivery across Pokhara" },
        ]),
      story: z
        .string()
        .default(
          "Manshree began in a family kitchen in Pokhara with recipes handed down through generations of Newari cooking. Every order is still made by hand, to order, with the same spices and patience we use at home. From a single plate of Choila to 10 kg of curry for a family celebration, you choose and we cook.",
        ),
    })
    .prefault({}),
  seo: z
    .object({
      title: z.string().default("Manshree Foods & Events | Authentic Newari Food & Catering in Pokhara"),
      description: z
        .string()
        .default(
          "Order authentic Newari food online in Pokhara. Samaybaji, Choila, Bara, Chatamari, Yomari, Sel Roti and Mo:Mo, plus catering for parties and Newari traditional events. Pre-orders and doorstep delivery.",
        ),
      keywords: z
        .array(z.string())
        .default([
          "Newari food Pokhara",
          "food delivery Pokhara",
          "catering Pokhara",
          "Choila",
          "Sel Roti",
          "Haluwa Swari",
          "Yomari",
          "Dashain food order",
        ]),
    })
    .prefault({}),
});

export type SiteSettings = z.infer<typeof settingsSchema>;

export function parseSettings(data: unknown): SiteSettings {
  const parsed = settingsSchema.safeParse(data ?? {});
  return parsed.success ? parsed.data : settingsSchema.parse({});
}
