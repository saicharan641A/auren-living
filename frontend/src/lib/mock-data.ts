import { NavItem } from "@/types/navigation.types";
import { Product, Category } from "@/types/product.types";

export const MOCK_NAVIGATION: NavItem[] = [
  {
    label: "Living",
    href: "/collections/living",
    children: [
      { label: "Sofas & Sectionals", href: "/collections/sofas", description: "Handcrafted comfort in textured linens and velvets" },
      { label: "Lounge Chairs", href: "/collections/lounge-chairs", description: "Sculptural seating designed for sanctuary spaces" },
      { label: "Coffee & Accent Tables", href: "/collections/coffee-tables", description: "Honoring organic stone, travertine, and smoked oak" },
      { label: "Credenzas & Media", href: "/collections/credenzas", description: "Architectural storage with fluted details" },
    ],
  },
  {
    label: "Dining",
    href: "/collections/dining",
    children: [
      { label: "Dining Tables", href: "/collections/dining-tables", description: "Solid wood and carved stone centerpieces" },
      { label: "Dining Chairs", href: "/collections/dining-chairs", description: "Ergonomic dining silhouettes in warm neutrals" },
      { label: "Bar & Counter Stools", href: "/collections/stools", description: "Minimalist heights with hand-finished frames" },
    ],
  },
  {
    label: "Bedroom",
    href: "/collections/bedroom",
    children: [
      { label: "Platform Beds", href: "/collections/beds", description: "Low-profile upholstered and solid timber frames" },
      { label: "Nightstands", href: "/collections/nightstands", description: "Soft-closing seamless bedside companions" },
      { label: "Dressers", href: "/collections/dressers", description: "Understated horizontal storage" },
    ],
  },
  {
    label: "Lighting",
    href: "/collections/lighting",
    children: [
      { label: "Pendant Lights", href: "/collections/pendants", description: "Sculpted ceramics and frosted alabaster globes" },
      { label: "Floor Lamps", href: "/collections/floor-lamps", description: "Slender brass and bronze arch silhouettes" },
      { label: "Table Lamps", href: "/collections/table-lamps", description: "Organic clay and travertine ambient light" },
    ],
  },
  {
    label: "Objects",
    href: "/collections/objects",
  },
  {
    label: "Stories",
    href: "/stories",
  },
];

export const MOCK_CATEGORIES: Category[] = [
  {
    id: "cat-1",
    name: "Living Sanctuaries",
    slug: "living",
    description: "Sculptural seating and organic travertine centerpieces.",
    image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
    itemCount: 42,
  },
  {
    id: "cat-2",
    name: "Dining Architecture",
    slug: "dining",
    description: "Solid timber tables and curated dining forms.",
    image: "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80",
    itemCount: 28,
  },
  {
    id: "cat-3",
    name: "Sculptural Lighting",
    slug: "lighting",
    description: "Atmospheric illumination in brushed bronze and alabaster.",
    image: "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80",
    itemCount: 19,
  },
  {
    id: "cat-4",
    name: "Ceramic & Stone Objects",
    slug: "objects",
    description: "Handcrafted vessels, raw marble bowls, and tactile accents.",
    image: "https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b?auto=format&fit=crop&w=800&q=80",
    itemCount: 34,
  },
];

export const MOCK_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    name: "Sienna Travertine Coffee Table",
    subtitle: "Honed Italian travertine stone with bullnose edge",
    category: "Living",
    price: 1850,
    originalPrice: 2100,
    rating: 4.9,
    reviewCount: 38,
    isNewArrival: true,
    isBestseller: true,
    images: [
      "https://images.unsplash.com/photo-1533090161767-e6ffed986b88?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Roman Travertine", "Sealed Matte Finish"],
    dimensions: '48"W x 28"D x 15"H',
    colors: [
      { name: "Warm Alabaster", hex: "#E8E0D5" },
      { name: "Silver Travertine", hex: "#C7C0B7" },
    ],
  },
  {
    id: "prod-2",
    name: "Paloma Bouclé Lounge Chair",
    subtitle: "Organic curve armchair in textured Belgian wool",
    category: "Living",
    price: 1420,
    rating: 4.8,
    reviewCount: 52,
    isBestseller: true,
    images: [
      "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1580481077197-22fca5665809?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Textured Bouclé", "Internal FSC Oak Frame"],
    dimensions: '34"W x 36"D x 29"H',
    colors: [
      { name: "Oat Cream", hex: "#F2ECE1" },
      { name: "Espresso Taupe", hex: "#63584E" },
      { name: "Olive Clay", hex: "#7E8271" },
    ],
  },
  {
    id: "prod-3",
    name: "Kanso Fluted Solid Oak Sideboard",
    subtitle: "Ribbed tamboured doors with brushed brass recessed pulls",
    category: "Dining",
    price: 2650,
    originalPrice: 2950,
    rating: 5.0,
    reviewCount: 24,
    images: [
      "https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["French White Oak", "Brushed Champagne Brass"],
    dimensions: '72"W x 19"D x 30"H',
    colors: [
      { name: "Natural White Oak", hex: "#D6C7B2" },
      { name: "Smoked Espresso", hex: "#3D352F" },
    ],
  },
  {
    id: "prod-4",
    name: "Aura Alabaster Sphere Pendant",
    subtitle: "Hand-turned natural stone pendant with dimmable warm ambient LED",
    category: "Lighting",
    price: 780,
    rating: 4.7,
    reviewCount: 19,
    isNewArrival: true,
    images: [
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Spanish Alabaster", "Aged Bronze Hardware"],
    dimensions: '12" Diameter, Adjustable Cord to 96"',
  },
  {
    id: "prod-5",
    name: "Verona Fluted Bronze Credenza",
    subtitle: "Smoked bronze glass doors with solid walnut architectural frame",
    category: "Living",
    price: 3200,
    originalPrice: 3600,
    rating: 4.9,
    reviewCount: 14,
    images: [
      "https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Smoked Bronze Glass", "American Walnut"],
    dimensions: '78"W x 20"D x 32"H',
    colors: [
      { name: "Smoked Walnut", hex: "#42362B" },
      { name: "Blackened Ash", hex: "#1F1D1C" },
    ],
  },
  {
    id: "prod-6",
    name: "Kyoto Low-Profile Platform Bed",
    subtitle: "Upholstered natural linen headboard with floating oak platform",
    category: "Bedroom",
    price: 2890,
    rating: 5.0,
    reviewCount: 31,
    isBestseller: true,
    images: [
      "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1540518614846-7ede433c4ef0?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Raw Heavy Linen", "Solid FSC European White Oak"],
    dimensions: '84"W x 90"L x 38"H (King)',
    colors: [
      { name: "Oat Linen", hex: "#ECE4D6" },
      { name: "Stone Taupe", hex: "#9E9589" },
    ],
  },
  {
    id: "prod-7",
    name: "Monolith Travertine Pedestal Plinth",
    subtitle: "Sculptural honed monolith display plinth with vein-matched corners",
    category: "Objects",
    price: 950,
    originalPrice: 1100,
    rating: 4.8,
    reviewCount: 22,
    images: [
      "https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1533090161767-e6ffed986b88?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Unfilled Roman Travertine"],
    dimensions: '14"W x 14"D x 36"H',
    colors: [
      { name: "Warm Alabaster", hex: "#E8E0D5" },
    ],
  },
  {
    id: "prod-8",
    name: "Solstice Raw Ceramic Amphora",
    subtitle: "Hand-thrown volcanic stoneware with textured mineral slip",
    category: "Objects",
    price: 340,
    rating: 4.9,
    reviewCount: 45,
    isNewArrival: true,
    images: [
      "https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Volcanic Stoneware", "Matte Mineral Glaze"],
    dimensions: '10" Diameter x 18"H',
  },
  {
    id: "prod-9",
    name: "Brutalist Carved Oak Dining Chair",
    subtitle: "Solid French oak dining silhouette with sculpted curvature",
    category: "Dining",
    price: 620,
    originalPrice: 720,
    rating: 4.8,
    reviewCount: 18,
    images: [
      "https://images.unsplash.com/photo-1503602642458-232111445657?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Solid French White Oak", "Matte Organic Oil Finish"],
    dimensions: '21"W x 22"D x 31"H',
    colors: [
      { name: "Natural Oak", hex: "#D6C7B2" },
      { name: "Ebonized Oak", hex: "#2B2623" },
    ],
  },
  {
    id: "prod-10",
    name: "Elysian Bouclé 3-Piece Curved Sectional",
    subtitle: "Organic serpent silhouette in heavyweight textured Italian bouclé",
    category: "Living",
    price: 3850,
    originalPrice: 4200,
    rating: 5.0,
    reviewCount: 29,
    isBestseller: true,
    images: [
      "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Belgian Textured Bouclé", "Kiln-Dried Hardwood Frame"],
    dimensions: '124"W x 64"D x 28"H',
    colors: [
      { name: "Oat Cream", hex: "#F2ECE1" },
      { name: "Warm Taupe", hex: "#8A7D71" },
    ],
  },
  {
    id: "prod-11",
    name: "Nocturne Cast Bronze Table Lamp",
    subtitle: "Hand-cast solid bronze dome lamp with warm rotary dimmer switch",
    category: "Lighting",
    price: 580,
    rating: 4.9,
    reviewCount: 37,
    isNewArrival: true,
    images: [
      "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Solid Cast Bronze", "Frosted Acrylic Diffuser"],
    dimensions: '14" Diameter x 18"H',
  },
  {
    id: "prod-12",
    name: "Kallos Solid Marble Low Stool",
    subtitle: "Honed Calacatta Viola low pedestal stool or sculptural bedside table",
    category: "Objects",
    price: 890,
    originalPrice: 980,
    rating: 4.7,
    reviewCount: 16,
    images: [
      "https://images.unsplash.com/photo-1533090161767-e6ffed986b88?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b?auto=format&fit=crop&w=800&q=80",
    ],
    materials: ["Italian Marble", "Hand-Honed Satin Finish"],
    dimensions: '16" Diameter x 17"H',
  },
];

/**
 * Resolves a product by its ID (e.g., 'prod-1') or its URL slug
 */
export function getProductByIdOrSlug(identifier: string): Product | undefined {
  if (!identifier) return undefined;
  const normalized = decodeURIComponent(identifier).toLowerCase().trim();
  return MOCK_PRODUCTS.find(
    (p) =>
      p.id.toLowerCase() === normalized ||
      p.slug?.toLowerCase() === normalized ||
      p.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") === normalized
  );
}

/**
 * Retrieves related products from the same or complementary category
 */
export function getRelatedProducts(currentProductId: string, category: string, limit = 4): Product[] {
  const sameCategory = MOCK_PRODUCTS.filter(
    (p) => p.id !== currentProductId && p.category.toLowerCase() === category.toLowerCase()
  );

  if (sameCategory.length >= limit) {
    return sameCategory.slice(0, limit);
  }

  const otherProducts = MOCK_PRODUCTS.filter(
    (p) => p.id !== currentProductId && p.category.toLowerCase() !== category.toLowerCase()
  );

  return [...sameCategory, ...otherProducts].slice(0, limit);
}

