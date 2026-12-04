export type Category = {
  id: string;
  slug: string;
  name: string;
  nameNe: string | null;
  description: string | null;
};

export type Dish = {
  id: string;
  slug: string;
  categoryId: string | null;
  name: string;
  nameNe: string | null;
  description: string;
  price: number;
  unit: string;
  variants: { name: string; price: number }[];
  imageUrl: string | null;
  isVeg: boolean;
  spiceLevel: number;
  tags: string[];
  isBestseller: boolean;
  isAvailable: boolean;
  isFestival: boolean;
};

export type Zone = { id: string; name: string; fee: number; minOrder: number };
export type Testimonial = { id: string; name: string; text: string; rating: number; source: string | null };
export type Faq = { id: string; question: string; answer: string };
