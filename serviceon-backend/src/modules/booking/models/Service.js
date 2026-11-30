const mongoose = require("mongoose");

const serviceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, default: "" },

    // High-res visual asset for service cards & detail page
    imageUrl: {
      type: String,
      default: "https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=800&q=80",
    },

    // Pricing & Dynamic Discount (e.g. 10%, 15%, 20%, 25%)
    basePrice: { type: Number, required: true },
    discountPercent: { type: Number, default: 20 },

    commissionPercent: { type: Number, default: 20 },

    category: {
      type: String,
      enum: ["cleaning", "cooking", "plumbing", "salon", "electrical", "other"],
      required: true,
    },

    rating: { type: Number, default: 4.8 },
    reviewCount: { type: Number, default: 124 },

    features: {
      type: [String],
      default: ["Background Verified Professionals", "100% Satisfaction Guarantee", "Eco-friendly Products"],
    },

    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

const Service = mongoose.model("Service", serviceSchema);
module.exports = Service;
