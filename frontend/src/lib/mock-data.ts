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
];
