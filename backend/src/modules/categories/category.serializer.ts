import type { CategoryChild, CategoryDocument } from "./category.model.js";

export interface CategoryDTO {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
  children?: CategoryChild[];
}

export function serializeCategory(
  doc: Pick<CategoryDocument, "_id" | "name" | "slug" | "description" | "image" | "children">,
  itemCount: number,
  includeChildren = false
): CategoryDTO {
  const dto: CategoryDTO = {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    image: doc.image,
    itemCount,
  };

  if (includeChildren) {
    dto.children = (doc.children || []).map((child) => ({
      name: child.name,
      slug: child.slug,
      ...(child.description ? { description: child.description } : {}),
    }));
  }

  return dto;
}
