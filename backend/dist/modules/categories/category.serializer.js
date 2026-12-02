export function serializeCategory(doc, itemCount, includeChildren = false) {
    const dto = {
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
