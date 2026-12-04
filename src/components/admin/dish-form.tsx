"use client";

import { useActionState, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";
import { deleteDish, saveDish } from "@/app/admin/actions";
import { Field, Panel, Toggle } from "./ui";

type Dish = {
  id: string;
  name: string;
  nameNe: string | null;
  slug: string;
  categoryId: string | null;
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
  sort: number;
};

export function DishForm({ dish, categories }: { dish?: Dish; categories: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(saveDish, undefined);
  const [variants, setVariants] = useState(dish?.variants ?? []);
  const [preview, setPreview] = useState<string | null>(dish?.imageUrl ?? null);

  return (
    <form action={action} className="grid gap-6 xl:grid-cols-[1fr_360px] [&>*]:min-w-0">
      <input type="hidden" name="id" value={dish?.id ?? ""} />
      <input type="hidden" name="imageUrl" value={dish?.imageUrl ?? ""} />
      <div className="space-y-6">
        <Panel title="Details">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name (English)">
              <input name="name" defaultValue={dish?.name} required className="input" />
            </Field>
            <Field label="Name (Nepali)">
              <input name="nameNe" defaultValue={dish?.nameNe ?? ""} className="input font-nepali" />
            </Field>
            <Field label="Category">
              <select name="categoryId" defaultValue={dish?.categoryId ?? ""} className="input">
                <option value="">No category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Web address" hint="Leave blank to create it from the name">
              <input name="slug" defaultValue={dish?.slug} className="input" placeholder="chicken-choila" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Description" hint="Describe taste, ingredients and serving. This text is also what Google and AI assistants read.">
                <textarea name="description" rows={4} defaultValue={dish?.description} className="input" />
              </Field>
            </div>
            <Field label="Price (Rs)">
              <input name="price" type="number" min={0} defaultValue={dish?.price ?? ""} required className="input" />
            </Field>
            <Field label="Unit" hint="plate, piece, kg, set, thali…">
              <input name="unit" defaultValue={dish?.unit ?? "plate"} className="input" />
            </Field>
          </div>
        </Panel>

        <Panel title="Portions (optional)">
          <p className="mb-3 text-sm text-ink-500">Add choices like &ldquo;Plate&rdquo; and &ldquo;1 kg&rdquo; with their own prices.</p>
          <div className="space-y-2">
            {variants.map((v, i) => (
              <div key={i} className="flex gap-2">
                <input name="variantName" defaultValue={v.name} placeholder="Portion name" className="input" />
                <input name="variantPrice" type="number" min={0} defaultValue={v.price || ""} placeholder="Price" className="input w-36" />
                <button type="button" onClick={() => setVariants((vs) => vs.filter((_, j) => j !== i))} className="rounded-xl px-3 text-ink-500 hover:bg-cream-200" aria-label="Remove portion">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setVariants((vs) => [...vs, { name: "", price: 0 }])} className="btn-ghost mt-3 px-4 py-2">
            <Plus className="h-4 w-4" /> Add portion
          </button>
        </Panel>
      </div>

      <div className="space-y-6">
        <Panel title="Photo">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="mb-3 aspect-[4/3] w-full rounded-xl object-cover" />
          ) : (
            <div className="mb-3 grid aspect-[4/3] place-items-center rounded-xl bg-cream-200 text-sm text-ink-500">No photo yet</div>
          )}
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setPreview(URL.createObjectURL(f));
            }}
            className="block w-full text-sm"
          />
          {dish?.imageUrl && (
            <div className="mt-3">
              <Toggle name="removeImage" label="Remove current photo" />
            </div>
          )}
        </Panel>
        <Panel title="Labels">
          <div className="space-y-3">
            <Toggle name="isAvailable" label="Available to order" defaultChecked={dish?.isAvailable ?? true} />
            <Toggle name="isBestseller" label="Bestseller (shown on home page)" defaultChecked={dish?.isBestseller} />
            <Toggle name="isFestival" label="Festival special" defaultChecked={dish?.isFestival} />
            <Toggle name="isVeg" label="Vegetarian" defaultChecked={dish?.isVeg} />
            <Field label="Spice level">
              <select name="spiceLevel" defaultValue={dish?.spiceLevel ?? 0} className="input">
                <option value={0}>Not spicy</option>
                <option value={1}>Mild</option>
                <option value={2}>Medium</option>
                <option value={3}>Hot</option>
              </select>
            </Field>
            <Field label="Tags" hint="Comma separated, used for search">
              <input name="tags" defaultValue={dish?.tags.join(", ")} className="input" />
            </Field>
            <Field label="Display order" hint="Lower numbers show first">
              <input name="sort" type="number" defaultValue={dish?.sort ?? 0} className="input" />
            </Field>
          </div>
        </Panel>
        {state?.error && (
          <p role="alert" className="rounded-xl bg-maroon-50 p-3 text-sm text-maroon-700">
            {state.error}
          </p>
        )}
        <button disabled={pending} className="btn-primary w-full py-3.5">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save dish
        </button>
        {dish && (
          <button
            type="button"
            onClick={() => confirm(`Delete ${dish.name}? This cannot be undone.`) && deleteDish(dish.id)}
            className="w-full rounded-full py-2 text-sm font-semibold text-maroon-600 hover:bg-maroon-50"
          >
            Delete dish
          </button>
        )}
      </div>
    </form>
  );
}
