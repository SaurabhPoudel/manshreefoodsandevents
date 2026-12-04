/**
 * Starter content for a new Manshree install. Prices marked PLACEHOLDER are
 * estimates until the owner confirms them in the admin. The site also falls
 * back to this data if the database is unreachable, so pages never break.
 */
export type SeedCategory = { slug: string; name: string; nameNe?: string; description: string };
export type SeedItem = {
  slug: string;
  category: string;
  name: string;
  nameNe?: string;
  description: string;
  price: number;
  unit: string;
  variants?: { name: string; price: number }[];
  isVeg?: boolean;
  spiceLevel?: number;
  tags?: string[];
  isBestseller?: boolean;
  isAvailable?: boolean;
  isFestival?: boolean;
};

export const seedCategories: SeedCategory[] = [
  {
    slug: "newari-specials",
    name: "Newari Specials",
    nameNe: "नेवारी परिकार",
    description: "Smoky Choila, Fokso and the flavours of a Newari bhoj, grilled and spiced the traditional way.",
  },
  {
    slug: "breakfast-sweets",
    name: "Breakfast & Sweets",
    nameNe: "खाजा र मिठाई",
    description: "Haluwa Swari, Sel Roti and Yomari, warm, sweet and made fresh every morning.",
  },
  {
    slug: "rice-sets",
    name: "Rice & Meal Sets",
    nameNe: "भात र सेट",
    description: "Complete plates for lunch, family dinners and office orders.",
  },
  {
    slug: "festival-rotis",
    name: "Festival Rotis",
    nameNe: "चाडपर्वका रोटी",
    description: "Dashain and Tihar classics: Sel Roti, Nimkin, Fini, Arsa, Anarsa and Khurma. Pre-order for puja, guests and gifting.",
  },
  {
    slug: "party-bulk",
    name: "Party & Bulk Orders",
    nameNe: "पार्टी अर्डर",
    description: "By the kilo for gatherings, office parties and celebrations. Order a day ahead.",
  },
];

export const seedItems: SeedItem[] = [
  {
    slug: "haluwa-swari",
    category: "breakfast-sweets",
    name: "Haluwa Swari",
    nameNe: "हलुवा सोरी",
    description:
      "Our bestseller. Soft, puffed Swari with warm, ghee-rich semolina Haluwa. The breakfast Pokhara keeps coming back for.",
    price: 180,
    unit: "set",
    isVeg: true,
    tags: ["breakfast", "sweet"],
    isBestseller: true,
  },
  {
    slug: "sel-roti",
    category: "breakfast-sweets",
    name: "Sel Roti",
    nameNe: "सेल रोटी",
    description: "Crisp outside, soft inside rice-flour rings, fried fresh (tato tato) to order.",
    price: 40,
    unit: "piece",
    variants: [
      { name: "1 piece", price: 40 },
      { name: "10 pieces", price: 380 },
    ],
    isVeg: true,
    tags: ["breakfast", "festival"],
    isBestseller: true,
  },
  {
    slug: "khuwa-yomari",
    category: "breakfast-sweets",
    name: "Khuwa Yomari",
    nameNe: "खुवा योमरी",
    description: "Steamed rice-flour dumpling stuffed with sweet khuwa. Hot, fresh and a Newari winter favourite.",
    price: 80,
    unit: "piece",
    isVeg: true,
    tags: ["sweet", "newari"],
  },
  {
    slug: "chicken-choila",
    category: "newari-specials",
    name: "Chicken Choila",
    nameNe: "कुखुराको छोयला",
    description:
      "Flame-grilled chicken tossed with mustard oil, fenugreek tempering, garlic, ginger and timur. Served with homemade mixed achar.",
    price: 350,
    unit: "plate",
    variants: [
      { name: "Plate", price: 350 },
      { name: "1 kg", price: 1600 },
    ],
    spiceLevel: 2,
    tags: ["newari", "grill"],
    isBestseller: true,
  },
  {
    slug: "buff-choila",
    category: "newari-specials",
    name: "Spicy Buff Choila",
    nameNe: "भैंसीको छोयला",
    description: "The classic Newari Choila: smoky grilled buffalo with fiery chilli, mustard oil and spices.",
    price: 380,
    unit: "plate",
    variants: [
      { name: "Plate", price: 380 },
      { name: "1 kg", price: 1800 },
    ],
    spiceLevel: 3,
    tags: ["newari", "grill"],
  },
  {
    slug: "duck-choila",
    category: "newari-specials",
    name: "Duck Choila",
    nameNe: "हाँसको छोयला",
    description: "Rich, smoky duck Choila made in small batches. A festive favourite.",
    price: 550,
    unit: "plate",
    spiceLevel: 2,
    tags: ["newari", "grill"],
  },
  {
    slug: "fokso",
    category: "newari-specials",
    name: "Fokso",
    nameNe: "फोक्सो",
    description: "A traditional Newari delicacy, spiced and fried. Coming soon to the Manshree menu.",
    price: 300,
    unit: "plate",
    spiceLevel: 2,
    tags: ["newari", "new"],
    isAvailable: false,
  },
  {
    slug: "mixed-achar",
    category: "newari-specials",
    name: "Homemade Mixed Achar",
    nameNe: "मिक्स अचार",
    description: "Tangy, spicy homemade pickle. The perfect side for Choila and Sel Roti.",
    price: 150,
    unit: "jar",
    isVeg: true,
    spiceLevel: 2,
    tags: ["side"],
  },
  {
    slug: "chicken-pulau-set",
    category: "rice-sets",
    name: "Chicken Pulau Set",
    nameNe: "चिकेन पुलाउ सेट",
    description: "Fragrant pulau with chicken curry, achar and salad. Order for yourself or the whole family.",
    price: 400,
    unit: "set",
    spiceLevel: 1,
    tags: ["lunch", "family"],
  },
  {
    slug: "dashain-thali",
    category: "rice-sets",
    name: "Festival Thali",
    nameNe: "दशैं थाली",
    description:
      "A full celebration plate: rice, meat curry, choila, achar, sel roti and seasonal sides. Perfect for family gatherings and office celebrations.",
    price: 750,
    unit: "thali",
    spiceLevel: 1,
    tags: ["festival", "family"],
    isFestival: true,
  },
  {
    slug: "nimkin",
    category: "festival-rotis",
    name: "Nimkin",
    nameNe: "निमकी",
    description: "Crunchy, savoury festival snack for your Dashain and Tihar platter and Bhai Tika.",
    price: 600,
    unit: "kg",
    isVeg: true,
    tags: ["festival"],
    isFestival: true,
  },
  {
    slug: "fini",
    category: "festival-rotis",
    name: "Fini Roti",
    nameNe: "फिनी रोटी",
    description: "Flaky, layered Fini roti, a must for festival gifting.",
    price: 700,
    unit: "kg",
    isVeg: true,
    tags: ["festival"],
    isFestival: true,
  },
  {
    slug: "arsa",
    category: "festival-rotis",
    name: "Arsa",
    nameNe: "अर्सा",
    description: "Sweet rice-and-jaggery roti, soft and fragrant.",
    price: 650,
    unit: "kg",
    isVeg: true,
    tags: ["festival", "sweet"],
    isFestival: true,
  },
  {
    slug: "anarsa",
    category: "festival-rotis",
    name: "Anarsa",
    nameNe: "अनर्सा",
    description: "Sesame-coated rice sweet, crisp and festive.",
    price: 700,
    unit: "kg",
    isVeg: true,
    tags: ["festival", "sweet"],
    isFestival: true,
  },
  {
    slug: "khurma",
    category: "festival-rotis",
    name: "Khurma",
    nameNe: "खुर्मा",
    description: "Sugar-glazed crunchy bites, made to order just the way you like them.",
    price: 600,
    unit: "kg",
    isVeg: true,
    tags: ["festival", "sweet"],
    isFestival: true,
  },
  {
    slug: "chicken-gravy-kg",
    category: "party-bulk",
    name: "Chicken Gravy (per kg)",
    nameNe: "चिकेन ग्रेभी",
    description: "Home-style chicken curry by the kilo for parties and gatherings. Customers order 10 kg at a time.",
    price: 1400,
    unit: "kg",
    spiceLevel: 1,
    tags: ["party", "bulk"],
  },
  {
    slug: "buff-choila-kg",
    category: "party-bulk",
    name: "Spicy Buff Choila (per kg)",
    nameNe: "भैंसीको छोयला (केजी)",
    description: "Our signature Choila in party quantities. Order a day ahead.",
    price: 1800,
    unit: "kg",
    spiceLevel: 3,
    tags: ["party", "bulk", "newari"],
  },
  {
    slug: "sel-roti-party",
    category: "party-bulk",
    name: "Sel Roti Party Pack (50 pcs)",
    nameNe: "सेल रोटी (५० वटा)",
    description: "Fifty fresh Sel Roti for puja, weddings and guests.",
    price: 1800,
    unit: "pack",
    isVeg: true,
    tags: ["party", "festival"],
  },
];

export const seedZones = [
  { name: "Lakeside", fee: 100, minOrder: 300 },
  { name: "Mahendrapul / New Road", fee: 80, minOrder: 300 },
  { name: "Chipledhunga / Bagar", fee: 100, minOrder: 300 },
  { name: "Prithvi Chowk / Nadipur", fee: 100, minOrder: 300 },
  { name: "Lamachaur / Hemja", fee: 200, minOrder: 800 },
  { name: "Other areas (we will confirm)", fee: 150, minOrder: 500 },
];

export const seedTestimonials = [
  {
    name: "Happy customer, Lakeside",
    text: "The Haluwa Swari tasted exactly like home. Warm, soft and delivered right on time.",
    rating: 5,
    source: "TikTok",
  },
  {
    name: "Party order, 10 kg Chicken Gravy",
    text: "We ordered 10 kg of chicken gravy and 5 kg of buff choila for our family function. Everyone asked where it was from!",
    rating: 5,
    source: "TikTok",
  },
  {
    name: "Dashain order",
    text: "Our Dashain rotis and choila were fresh, hygienic and full of flavour. Ordering again for Tihar.",
    rating: 5,
    source: "Customer review",
  },
];

export const seedFaqs = [
  {
    question: "Which areas of Pokhara do you deliver to?",
    answer:
      "We deliver across Pokhara, including Lakeside, Mahendrapul, Chipledhunga, Prithvi Chowk and nearby areas. The delivery fee for your area is shown at checkout.",
  },
  {
    question: "Can I order for the same day?",
    answer:
      "Yes, most daily items can be ordered for the same day before the cut-off time shown at checkout. Party and festival orders should be placed at least a day ahead.",
  },
  {
    question: "How do I pay?",
    answer: "Pay online with Khalti or eSewa, or choose cash on delivery.",
  },
  {
    question: "Do you take bulk and party orders?",
    answer:
      "Yes. We regularly cook 5 to 10 kg orders for family functions, office parties and festivals. Use the Party & Bulk section or contact us for a custom quote.",
  },
  {
    question: "Is your food homemade?",
    answer:
      "Everything is cooked fresh in small batches in our Pokhara kitchen, using traditional Newari recipes and spices.",
  },
];
