/**
 * Starter content for a new Manshree install, taken from the printed menu. The site also falls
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
  /** Starter photo under /public; owners replace it by uploading their own. */
  image?: string;
};

export const seedCategories: SeedCategory[] = [
  {
    slug: "newari-specials",
    name: "Newari Specials",
    nameNe: "नेवारी परिकार",
    description: "Samaybaji, Bara, Chatamari, Yomari and smoky Choila, made the traditional Newari way.",
  },
  {
    slug: "breakfast-sweets",
    name: "Breakfast & Sweets",
    nameNe: "खाजा र मिठाई",
    description: "Sel Roti, Haluwa Swaari, Malpuwa and Gwaramari, warm and fresh every morning. Halwa and Kheer by the kilo.",
  },
  {
    slug: "momo-snacks",
    name: "Momo, Chowmein & Snacks",
    nameNe: "मःम, चाउमिन र खाजा",
    description: "Momo and Chowmein in chicken, buff or veg, plus Shaphaley and Alu Chop.",
  },
  {
    slug: "party-bulk",
    name: "Catering & Events",
    nameNe: "क्याटरिङ र कार्यक्रम",
    description:
      "Snacks and main course menus on request for parties, bel bibaha and Newari traditional events. We take pre-orders.",
  },
];

export const seedItems: SeedItem[] = [
  {
    slug: "samaybaji",
    image: "/dishes/samaybaji.webp",
    category: "newari-specials",
    name: "Samaybaji",
    nameNe: "समयबजी",
    description: "The Newari feast plate: chiura, choila, bhatmas, bodi sadheko, aalu sadheko, bara and lasun aduwa.",
    price: 350,
    unit: "plate",
    spiceLevel: 2,
    tags: ["newari", "set"],
    isBestseller: true,
    isFestival: true,
  },
  {
    slug: "bara",
    image: "/dishes/bara.webp",
    category: "newari-specials",
    name: "Bara",
    nameNe: "बारा",
    description: "Newari lentil pancake, fried fresh. Plain, with egg, or mixed.",
    price: 100,
    unit: "piece",
    variants: [
      { name: "Plain", price: 100 },
      { name: "Egg", price: 150 },
      { name: "Mix", price: 250 },
    ],
    tags: ["newari"],
    isFestival: true,
  },
  {
    slug: "chatamari",
    image: "/dishes/chatamari.webp",
    category: "newari-specials",
    name: "Chatamari",
    nameNe: "चटामरी",
    description: "Thin Newari rice-flour crepe topped with egg, or with egg and minced meat.",
    price: 150,
    unit: "piece",
    variants: [
      { name: "Egg", price: 150 },
      { name: "Mix", price: 250 },
    ],
    tags: ["newari"],
    isFestival: true,
  },
  {
    slug: "yomari",
    image: "/dishes/yomari.webp",
    category: "newari-specials",
    name: "Yomari",
    nameNe: "योमरी",
    description: "Steamed rice-flour dumpling filled with chaaku (molasses) or khuwa. We can make large quantities on demand.",
    price: 80,
    unit: "piece",
    variants: [
      { name: "Chaaku", price: 80 },
      { name: "Khuwa", price: 100 },
    ],
    isVeg: true,
    tags: ["newari", "sweet"],
    isBestseller: true,
    isFestival: true,
  },
  {
    slug: "choila",
    image: "/dishes/choila.webp",
    category: "newari-specials",
    name: "Buff / Chicken Choila",
    nameNe: "छोयला",
    description: "Flame-grilled meat tossed with mustard oil, fenugreek tempering, garlic, ginger and chilli. Sold by the kilo.",
    price: 1500,
    unit: "kg",
    variants: [
      { name: "Buff, 1 kg", price: 1500 },
      { name: "Chicken, 1 kg", price: 1500 },
    ],
    spiceLevel: 3,
    tags: ["newari", "grill", "bulk"],
    isBestseller: true,
    isFestival: true,
  },
  {
    slug: "duck-choila",
    category: "newari-specials",
    name: "Duck Choila (bone in)",
    nameNe: "हाँसको छोयला",
    description: "Rich, smoky duck Choila, bone in. Sold by the kilo.",
    price: 2500,
    unit: "kg",
    spiceLevel: 2,
    tags: ["newari", "grill", "bulk"],
  },
  {
    slug: "sel-roti",
    image: "/dishes/sel-roti.webp",
    category: "breakfast-sweets",
    name: "Sel Roti",
    nameNe: "सेल रोटी",
    description: "Crisp outside, soft inside rice-flour rings, fried fresh. Have it on its own or as a plate with aalu dum.",
    price: 50,
    unit: "piece",
    variants: [
      { name: "1 piece", price: 50 },
      { name: "Plate with aalu dum", price: 100 },
    ],
    isVeg: true,
    tags: ["breakfast", "festival"],
    isBestseller: true,
  },
  {
    slug: "haluwa-swari",
    image: "/dishes/haluwa-swari.webp",
    category: "breakfast-sweets",
    name: "Haluwa & Swaari",
    nameNe: "हलुवा सोरी",
    description: "Two soft, puffed Swaari with warm, ghee-rich Haluwa.",
    price: 150,
    unit: "set of 2",
    isVeg: true,
    tags: ["breakfast", "sweet"],
    isBestseller: true,
  },
  {
    slug: "malpuwa",
    category: "breakfast-sweets",
    name: "Malpuwa",
    nameNe: "मालपुवा",
    description: "Sweet, soft fried pancake, a festival favourite.",
    price: 25,
    unit: "piece",
    isVeg: true,
    tags: ["sweet", "festival"],
  },
  {
    slug: "gwaramari",
    image: "/dishes/gwaramari.webp",
    category: "breakfast-sweets",
    name: "Gwaramari",
    nameNe: "ग्वारामरी",
    description: "Crispy outside, fluffy inside Newari fried bread balls. 20 pieces in a packet.",
    price: 200,
    unit: "packet (20 pcs)",
    isVeg: true,
    tags: ["breakfast", "newari"],
  },
  {
    slug: "halwa-kg",
    category: "breakfast-sweets",
    name: "Halwa",
    nameNe: "हलुवा",
    description: "Ghee-rich semolina Halwa by the kilo, for puja, guests and gatherings.",
    price: 600,
    unit: "kg",
    isVeg: true,
    tags: ["sweet", "bulk"],
  },
  {
    slug: "kheer-kg",
    category: "breakfast-sweets",
    name: "Kheer",
    nameNe: "खीर",
    description: "Creamy rice pudding by the kilo.",
    price: 800,
    unit: "kg",
    isVeg: true,
    tags: ["sweet", "bulk"],
  },
  {
    slug: "momo",
    image: "/dishes/momo.webp",
    category: "momo-snacks",
    name: "Mo:Mo",
    nameNe: "मःम",
    description: "Steamed dumplings with homemade achar. Chicken, buff or veg.",
    price: 100,
    unit: "plate",
    variants: [
      { name: "Chicken", price: 140 },
      { name: "Buff", price: 140 },
      { name: "Veg", price: 100 },
    ],
    spiceLevel: 1,
    tags: ["snack"],
    isBestseller: true,
  },
  {
    slug: "chowmein",
    image: "/dishes/chowmein.webp",
    category: "momo-snacks",
    name: "Chowmein",
    nameNe: "चाउमिन",
    description: "Stir-fried noodles with vegetables. Chicken, buff or veg.",
    price: 100,
    unit: "plate",
    variants: [
      { name: "Chicken", price: 140 },
      { name: "Buff", price: 140 },
      { name: "Veg", price: 100 },
    ],
    spiceLevel: 1,
    tags: ["snack"],
  },
  {
    slug: "shaphaley",
    image: "/dishes/shaphaley.webp",
    category: "momo-snacks",
    name: "Shaphaley",
    nameNe: "शफाले",
    description: "Crispy fried bread stuffed with spiced meat.",
    price: 70,
    unit: "piece",
    spiceLevel: 1,
    tags: ["snack"],
  },
  {
    slug: "alu-chop",
    category: "momo-snacks",
    name: "Alu Chop",
    nameNe: "आलु चप",
    description: "Spiced potato fritter, fried golden.",
    price: 30,
    unit: "piece",
    isVeg: true,
    spiceLevel: 1,
    tags: ["snack"],
  },
  {
    slug: "snacks-package",
    category: "party-bulk",
    name: "Snacks Menu (events)",
    nameNe: "खाजा प्याकेज",
    description:
      "For parties and events: sweet corn or peanut sadeko, alu dum, soyabean choila, chicken roast / chicken choila / paneer chilli, and prawn or papad.",
    price: 500,
    unit: "person",
    spiceLevel: 1,
    tags: ["catering", "event"],
  },
  {
    slug: "main-course-package",
    category: "party-bulk",
    name: "Main Course Menu (events)",
    nameNe: "मुख्य खाना प्याकेज",
    description:
      "For parties and events: pulau, rajma curry, mix veg, golbheda bhyatal and green salad, with your choice of one gravy.",
    price: 700,
    unit: "person",
    variants: [
      { name: "Chicken or Mattar Paneer gravy", price: 700 },
      { name: "Fish gravy", price: 800 },
      { name: "Mutton gravy", price: 900 },
    ],
    tags: ["catering", "event"],
  },
];

/** Slugs from the original placeholder menu, retired when the real menu was added. */
export const retiredSeedSlugs = {
  items: [
    "khuwa-yomari",
    "chicken-choila",
    "buff-choila",
    "fokso",
    "mixed-achar",
    "chicken-pulau-set",
    "dashain-thali",
    "nimkin",
    "fini",
    "arsa",
    "anarsa",
    "khurma",
    "chicken-gravy-kg",
    "buff-choila-kg",
    "sel-roti-party",
  ],
  categories: ["rice-sets", "festival-rotis"],
};

/**
 * Starter menu versions. 2: the printed menu (dishes, prices, options).
 * 3: starter photos, added only to dishes that have no photo yet.
 */
export const SEED_MENU_VERSION = 3;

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
      "Yes. We regularly cook 5 to 10 kg orders for family functions, office parties and festivals. See the Catering & Events menus or contact us for a custom quote.",
  },
  {
    question: "Is your food homemade?",
    answer:
      "Everything is cooked fresh in small batches in our Pokhara kitchen, using traditional Newari recipes and spices.",
  },
];
