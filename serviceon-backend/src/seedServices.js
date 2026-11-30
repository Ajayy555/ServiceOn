require("dotenv").config();
const mongoose = require("mongoose");
const Category = require("./modules/booking/models/Category");
const Service = require("./modules/booking/models/Service");

const RICH_CATEGORIES = [
  {
    name: "Deep Cleaning",
    slug: "cleaning",
    iconName: "Sparkles",
    defaultDiscountPercent: 20,
    imageUrl: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80",
    description: "Home, Sofa, Kitchen & Bathroom deep cleaning by verified professionals",
  },
  {
    name: "Gourmet Cooking",
    slug: "cooking",
    iconName: "Utensils",
    defaultDiscountPercent: 25,
    imageUrl: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80",
    description: "Expert home cooks and personal chefs for daily meals or special occasions",
  },
  {
    name: "Plumbing Repair",
    slug: "plumbing",
    iconName: "Wrench",
    defaultDiscountPercent: 10,
    imageUrl: "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=800&q=80",
    description: "Emergency tap leakages, pipe blockages, and drain unblocking",
  },
  {
    name: "Salon & Spa",
    slug: "salon",
    iconName: "Scissors",
    defaultDiscountPercent: 20,
    imageUrl: "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?auto=format&fit=crop&w=800&q=80",
    description: "At-home facial, haircut, massage, and grooming services",
  },
  {
    name: "Electrician",
    slug: "electrical",
    iconName: "Zap",
    defaultDiscountPercent: 15,
    imageUrl: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80",
    description: "AC jet service, wiring, lighting installation, and appliance repair",
  },
];

const RICH_SERVICES = [
  {
    name: "Full House Deep Cleaning (2BHK/3BHK)",
    description: "Complete home sanitization, kitchen degreasing, bathroom scrubbing & floor polishing using industrial-grade machines.",
    category: "cleaning",
    basePrice: 2499,
    discountPercent: 20,
    commissionPercent: 20,
    rating: 4.9,
    reviewCount: 312,
    imageUrl: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80",
    features: [
      "Kitchen degreasing & appliance exterior wiping",
      "Bathroom deep scrubbing & tile descaling",
      "Sofa, mattress & carpet vacuuming",
      "Hard-water stain removal",
    ],
  },
  {
    name: "Sofa & Upholstery Shampooing",
    description: "Deep foam extraction shampooing for 5-seater sofa set to remove allergens, dust mites, and tough food stains.",
    category: "cleaning",
    basePrice: 999,
    discountPercent: 15,
    commissionPercent: 20,
    rating: 4.8,
    reviewCount: 184,
    imageUrl: "https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80",
    features: ["Fabric-safe organic shampoo", "Deep suction moisture extraction", "99% stain reduction"],
  },
  {
    name: "Personal Chef for Home Meal / Party",
    description: "Experienced North/South Indian & Continental chef prepares customized fresh meals right in your home kitchen.",
    category: "cooking",
    basePrice: 1499,
    discountPercent: 25,
    commissionPercent: 25,
    rating: 4.9,
    reviewCount: 240,
    imageUrl: "https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=800&q=80",
    features: [
      "Customized menu (Up to 4 dishes + dessert)",
      "Hygiene & hairnet compliant chef",
      "Post-cooking stove & counter cleanup",
    ],
  },
  {
    name: "Plumbing Leak & Drain Unclogging",
    description: "Instant resolution for tap leakages, sink blockages, toilet flush repairs & pipe replacement.",
    category: "plumbing",
    basePrice: 499,
    discountPercent: 10,
    commissionPercent: 20,
    rating: 4.7,
    reviewCount: 156,
    imageUrl: "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?auto=format&fit=crop&w=800&q=80",
    features: ["30-minute emergency arrival", "Advanced drain auger tools", "90-day service warranty"],
  },
  {
    name: "At-Home Luxury Facial & Glow Spa",
    description: "Relaxing facial, skin rejuvenation, arm waxing & de-tan treatment by certified salon experts at home.",
    category: "salon",
    basePrice: 1299,
    discountPercent: 20,
    commissionPercent: 20,
    rating: 4.9,
    reviewCount: 420,
    imageUrl: "https://images.unsplash.com/photo-1560750588-73207b1ef5b8?auto=format&fit=crop&w=800&q=80",
    features: ["Single-use hygienic kit", "O3+/VLCC premium products", "Relaxing face & neck massage"],
  },
  {
    name: "AC Repair & Jet Service",
    description: "High-pressure jet pump cleaning of indoor/outdoor unit, gas level check, and cooling optimization.",
    category: "electrical",
    basePrice: 699,
    discountPercent: 15,
    commissionPercent: 20,
    rating: 4.8,
    reviewCount: 295,
    imageUrl: "https://images.unsplash.com/photo-1621905251189-08b45d6a269e?auto=format&fit=crop&w=800&q=80",
    features: ["Foam + Jet wash jacket technology", "Gas leak check with gauge", "30-day cooling guarantee"],
  },
];

async function seed() {
  try {
    await mongoose.connect(process.env.MONGO_URI || "mongodb://localhost:27017/serviceon");
    console.log("Connected to MongoDB for seeding...");

    await Category.deleteMany({});
    await Service.deleteMany({});

    const seededCats = await Category.insertMany(RICH_CATEGORIES);
    const seededSvcs = await Service.insertMany(RICH_SERVICES);

    console.log(`✅ Successfully seeded ${seededCats.length} Categories and ${seededSvcs.length} Services!`);
    process.exit(0);
  } catch (err) {
    console.error("Seeding error:", err.message);
    process.exit(1);
  }
}

seed();
