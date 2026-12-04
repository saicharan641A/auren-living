import dns from "node:dns";

dns.setServers(["8.8.8.8", "8.8.4.4"]);

import "dotenv/config";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { CategoryModel } from "../modules/categories/category.model.js";
import { ProductModel } from "../modules/products/product.model.js";

if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("Refusing to run development seed script in production without --force");
  process.exit(1);
}

const SEED_CATEGORIES = [
  {
    name: "Living",
    slug: "living",
    description: "Sculptural seating and organic travertine centerpieces.",
    image: "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
    displayOrder: 1,
    isFeatured: true,
    isActive: true,
    children: [
      { name: "Sofas & Sectionals", slug: "sofas" },
      { name: "Lounge Chairs", slug: "lounge-chairs" },
      { name: "Coffee & Accent Tables", slug: "coffee-tables" },
      { name: "Credenzas & Media", slug: "credenzas" },
    ],
  },
  {
    name: "Dining",
    slug: "dining",
    description: "Solid timber tables and curated dining forms.",
    image: "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80",
    displayOrder: 2,
    isFeatured: true,
    isActive: true,
    children: [
      { name: "Dining Tables", slug: "dining-tables" },
      { name: "Dining Chairs", slug: "dining-chairs" },
      { name: "Bar & Counter Stools", slug: "stools" },
    ],
  },
  {
    name: "Bedroom",
    slug: "bedroom",
    description: "Low-profile upholstered and solid timber sanctuary forms.",
    image: "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
    displayOrder: 3,
    isFeatured: false,
    isActive: true,
    children: [
      { name: "Platform Beds", slug: "beds" },
      { name: "Nightstands", slug: "nightstands" },
      { name: "Dressers", slug: "dressers" },
    ],
  },
  {
    name: "Lighting",
    slug: "lighting",
    description: "Atmospheric illumination in brushed bronze and alabaster.",
    image: "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80",
    displayOrder: 4,
    isFeatured: true,
    isActive: true,
    children: [
      { name: "Pendant Lights", slug: "pendants" },
      { name: "Floor Lamps", slug: "floor-lamps" },
      { name: "Table Lamps", slug: "table-lamps" },
    ],
  },
  {
    name: "Objects",
    slug: "objects",
    description: "Handcrafted vessels, raw marble bowls, and tactile accents.",
    image: "https://images.unsplash.com/photo-1579656381226-5fc0f0100c3b?auto=format&fit=crop&w=800&q=80",
    displayOrder: 5,
    isFeatured: true,
    isActive: true,
    children: [],
  },
];

async function seedCatalog() {
  await connectDB();

  const categoryIdBySlug = new Map<string, mongoose.Types.ObjectId>();

  for (const cat of SEED_CATEGORIES) {
    const doc = await CategoryModel.findOneAndUpdate(
      { slug: cat.slug },
      { $set: cat },
      { upsert: true, new: true }
    );
    categoryIdBySlug.set(cat.slug, doc._id as mongoose.Types.ObjectId);
  }

  const seedProducts = [
    {
      name: "Sienna Travertine Coffee Table",
      slug: "sienna-travertine-coffee-table",
      subtitle: "Honed Italian travertine stone with bullnose edge",
      description:
        "Conceived as an architectural centerpiece for tranquil residential sanctuaries. Every element celebrates raw, unhurried honesty of authentic stone.",
      category: categoryIdBySlug.get("living")!,
      subCategorySlug: "coffee-tables",
      images: [
        "https://images.unsplash.com/photo-1533090161767-e6ffed986b88?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Roman Travertine", "Sealed Matte Finish"],
      dimensions: '48"W x 28"D x 15"H',
      specs: { Assembly: "Included via White-Glove team" },
      careInstructions: "Dust regularly with a dry microfiber cloth. Avoid acidic cleaners.",
      origin: "Tivoli, Italy",
      leadTime: "Lead time confirmed upon order",
      rating: 4.9,
      reviewCount: 38,
      isNewArrival: true,
      isBestseller: true,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_sienna_alabaster",
          sku: "AUR-LVG-SIN-ALB-01",
          name: "Warm Alabaster",
          hex: "#E8E0D5",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 6,
          isActive: true,
        },
        {
          variantId: "var_sienna_silver",
          sku: "AUR-LVG-SIN-SLV-02",
          name: "Silver Travertine",
          hex: "#C7C0B7",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 4,
          isActive: true,
        },
      ],
    },
    {
      name: "Paloma Bouclé Lounge Chair",
      slug: "paloma-boucle-lounge-chair",
      subtitle: "Organic curve armchair in textured Belgian wool",
      description:
        "Low-slung lounge silhouette upholstered in heavyweight Belgian bouclé over a kiln-dried FSC oak frame.",
      category: categoryIdBySlug.get("living")!,
      subCategorySlug: "lounge-chairs",
      images: [
        "https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1580481077197-22fca5665809?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Textured Bouclé", "Internal FSC Oak Frame"],
      dimensions: '34"W x 36"D x 29"H',
      specs: { Frame: "FSC Certified White Oak" },
      careInstructions: "Vacuum gently with a soft brush attachment.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.8,
      reviewCount: 52,
      isNewArrival: false,
      isBestseller: true,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_paloma_oat",
          sku: "AUR-LVG-PAL-OAT-01",
          name: "Oat Cream",
          hex: "#F2ECE1",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 5,
          isActive: true,
        },
        {
          variantId: "var_paloma_espresso",
          sku: "AUR-LVG-PAL-ESP-02",
          name: "Espresso Taupe",
          hex: "#63584E",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 3,
          isActive: true,
        },
      ],
    },
    {
      name: "Kanso Fluted Solid Oak Sideboard",
      slug: "kanso-fluted-solid-oak-sideboard",
      subtitle: "Ribbed tamboured doors with brushed brass recessed pulls",
      description:
        "Architectural dining credenza crafted from solid French white oak with hand-fluted sliding doors.",
      category: categoryIdBySlug.get("dining")!,
      subCategorySlug: "dining-tables",
      images: [
        "https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["French White Oak", "Brushed Champagne Brass"],
      dimensions: '72"W x 19"D x 30"H',
      specs: { Joinery: "Mortise and tenon" },
      careInstructions: "Wipe with a damp cloth following wood grain; dry immediately.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 5.0,
      reviewCount: 24,
      isNewArrival: false,
      isBestseller: false,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_kanso_natural",
          sku: "AUR-DIN-KAN-NAT-01",
          name: "Natural White Oak",
          hex: "#D6C7B2",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 2,
          isActive: true,
        },
      ],
    },
    {
      name: "Aura Alabaster Sphere Pendant",
      slug: "aura-alabaster-sphere-pendant",
      subtitle: "Hand-turned natural stone pendant with dimmable warm ambient LED",
      description:
        "Luminous Spanish alabaster diffuser suspended from aged bronze hardware.",
      category: categoryIdBySlug.get("lighting")!,
      subCategorySlug: "pendants",
      images: [
        "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Spanish Alabaster", "Aged Bronze Hardware"],
      dimensions: '12" Diameter, Adjustable Cord to 96"',
      specs: { Illumination: "2700K Warm LED" },
      careInstructions: "Dust gently with a dry cloth when switched off.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.7,
      reviewCount: 19,
      isNewArrival: true,
      isBestseller: false,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_aura_alabaster",
          sku: "AUR-LGT-AUR-ALB-01",
          name: "Natural Alabaster",
          hex: "#F2ECE1",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 8,
          isActive: true,
        },
      ],
    },
    {
      name: "Kyoto Low-Profile Platform Bed",
      slug: "kyoto-low-profile-platform-bed",
      subtitle: "Upholstered natural linen headboard with floating oak platform",
      description:
        "Grounded timber sanctuary bed with breathable linen headboard upholstery.",
      category: categoryIdBySlug.get("bedroom")!,
      subCategorySlug: "beds",
      images: [
        "https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1540518614846-7ede433c4ef0?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Raw Heavy Linen", "Solid FSC European White Oak"],
      dimensions: '84"W x 90"L x 38"H (King)',
      specs: { Size: "King" },
      careInstructions: "Spot clean linen with mild neutral detergent.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 5.0,
      reviewCount: 31,
      isNewArrival: false,
      isBestseller: true,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_kyoto_linen",
          sku: "AUR-BED-KYO-OAT-01",
          name: "Oat Linen",
          hex: "#ECE4D6",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 3,
          isActive: true,
        },
      ],
    },
    {
      name: "Solstice Raw Ceramic Amphora",
      slug: "solstice-raw-ceramic-amphora",
      subtitle: "Hand-thrown volcanic stoneware with textured mineral slip",
      description:
        "Small-batch stoneware vessel finished in matte mineral slip.",
      category: categoryIdBySlug.get("objects")!,
      images: [
        "https://images.unsplash.com/photo-1612196808214-b8e1d6145a8c?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Volcanic Stoneware", "Matte Mineral Glaze"],
      dimensions: '10" Diameter x 18"H',
      specs: { Care: "Dry floral use recommended" },
      careInstructions: "Wipe with dry cloth.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.9,
      reviewCount: 45,
      isNewArrival: true,
      isBestseller: false,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_solstice_mineral",
          sku: "AUR-OBJ-SOL-MIN-01",
          name: "Mineral Clay",
          hex: "#B8AEA2",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 10,
          isActive: true,
        },
      ],
    },
    {
      name: "Lumen Brushed Bronze Floor Lamp",
      slug: "lumen-brushed-bronze-floor-lamp",
      subtitle: "Slender architectural arc with linen drum diffuser",
      description:
        "Precision-turned solid brass and brushed bronze stem paired with a hand-loomed Belgian linen shade for warm, glare-free ambient illumination.",
      category: categoryIdBySlug.get("lighting"),
      subCategorySlug: "floor-lamps",
      images: [
        "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Brushed Bronze", "Belgian Linen"],
      dimensions: '16"W x 16"D x 64"H',
      specs: { Bulb: "E27 Warm LED included", Cord: "Braided silk" },
      careInstructions: "Dust brass with dry microfiber cloth.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.8,
      reviewCount: 22,
      isNewArrival: true,
      isBestseller: false,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_lumen_bronze",
          sku: "AUR-LGT-LUM-BRZ-01",
          name: "Aged Bronze",
          hex: "#6B5344",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 7,
          isActive: true,
        },
        {
          variantId: "var_lumen_brass",
          sku: "AUR-LGT-LUM-BRS-02",
          name: "Satin Brass",
          hex: "#C2A36B",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 4,
          isActive: true,
        },
      ],
    },
    {
      name: "Maris Limestone Dining Table",
      slug: "maris-limestone-dining-table",
      subtitle: "Monolithic honed limestone pedestal dining centerpiece",
      description:
        "Carved from Indian sedimentary limestone with twin fluted plinths. Currently out of stock for testing availability and purchase restrictions.",
      category: categoryIdBySlug.get("dining"),
      subCategorySlug: "dining-tables",
      images: [
        "https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Honed Limestone"],
      dimensions: '96"W x 42"D x 30"H',
      specs: { Seating: "8-10 Guests" },
      careInstructions: "Clean with pH-neutral stone soap.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.9,
      reviewCount: 18,
      isNewArrival: false,
      isBestseller: true,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_maris_chalk",
          sku: "AUR-DIN-MAR-CHK-01",
          name: "Chalk Limestone",
          hex: "#E5DFD3",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 0,
          isActive: true,
        },
      ],
    },
    {
      name: "Sora Walnut Modular Sofa",
      slug: "sora-walnut-modular-sofa",
      subtitle: "Deep-seated architectural sofa on exposed walnut plinth",
      description:
        "Modular three-seat sanctuary sofa upholstered in breathable performance linen over a kiln-dried walnut perimeter base.",
      category: categoryIdBySlug.get("living"),
      subCategorySlug: "sofas",
      images: [
        "https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Performance Linen", "Kiln-Dried Walnut"],
      dimensions: '104"W x 40"D x 29"H',
      specs: { Cushions: "Feather-down wrapped high-resiliency core" },
      careInstructions: "Professional upholstery cleaning recommended.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.9,
      reviewCount: 41,
      isNewArrival: true,
      isBestseller: true,
      isPublished: true,
      isActive: true,
      variants: [
        {
          variantId: "var_sora_oat",
          sku: "AUR-LIV-SOR-OAT-01",
          name: "Oatmeal Linen",
          hex: "#DDD4C6",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 5,
          isActive: true,
        },
        {
          variantId: "var_sora_moss",
          sku: "AUR-LIV-SOR-MOS-02",
          name: "Olive Moss",
          hex: "#6E735B",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 2,
          isActive: true,
        },
      ],
    },
    {
      name: "Verona Archived Linen Ottoman",
      slug: "verona-archived-linen-ottoman",
      subtitle: "Archived cylindrical bouclé and linen footrest",
      description:
        "Inactive catalog item retained for testing visibility restrictions between public storefront and admin catalog views.",
      category: categoryIdBySlug.get("living"),
      subCategorySlug: "lounge-chairs",
      images: [
        "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80",
      ],
      materials: ["Washed Linen", "Solid Ash"],
      dimensions: '22" Diameter x 17"H',
      specs: { Status: "Archived seasonal edition" },
      careInstructions: "Vacuum gently with soft brush attachment.",
      origin: "Crafted for India Collection",
      leadTime: "Lead time confirmed upon order",
      rating: 4.7,
      reviewCount: 9,
      isNewArrival: false,
      isBestseller: false,
      isPublished: true,
      isActive: false,
      variants: [
        {
          variantId: "var_verona_sand",
          sku: "AUR-LIV-VER-SND-01",
          name: "Warm Sand",
          hex: "#CBBBA6",
          pricePaise: null,
          originalPricePaise: null,
          isPriceApproved: false,
          stockQuantity: 3,
          isActive: true,
        },
      ],
    },
  ];

  for (const prod of seedProducts) {
    await ProductModel.findOneAndUpdate(
      { slug: prod.slug },
      { $set: prod },
      { upsert: true, new: true }
    );
  }

  console.log(
    `Seeded ${SEED_CATEGORIES.length} categories and ${seedProducts.length} unapproved-price products (isPriceApproved: false, pricePaise: null).`
  );
  await mongoose.disconnect();
}

seedCatalog().catch(async (err) => {
  console.error("Catalog seed failed:", err);
  await mongoose.disconnect();
  process.exit(1);
});
