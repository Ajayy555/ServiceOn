const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const addressSchema = new mongoose.Schema({
  label: { type: String, default: "Home" },
  houseNo: { type: String, required: true },
  street: { type: String, required: true },
  landmark: { type: String, default: "" },
  city: { type: String, required: true, default: "Chandigarh" },
  pincode: { type: String, required: true, default: "160017" },
  lat: { type: Number, required: true, default: 30.7333 },
  lng: { type: Number, required: true, default: 76.7794 },
  isDefault: { type: Boolean, default: false },
});

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, minlength: 6 },
    passwordHash: { type: String },
    phone: { type: String, default: "" },
    role: {
      type: String,
      enum: ["customer", "staff", "ops", "support", "admin"],
      default: "customer",
    },
    // Granular Module Permissions for Team Members
    permissions: {
      type: [String],
      default: ["manage_bookings"],
      enum: ["manage_bookings", "manage_staff", "manage_categories", "manage_finance", "support_chat"],
    },
    // Saved Customer Addresses
    addresses: [addressSchema],
    // Primary GeoJSON Location for Staff Matching & Customer Geo-pin
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [76.7794, 30.7333] }, // [lng, lat]
    },
    // Staff-Specific Attributes
    specialization: [{ type: String }],
    isAvailable: { type: Boolean, default: true },
    cashCollected: { type: Number, default: 0 }, // COD cash collected by staff needing settlement
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.index({ location: "2dsphere" });

userSchema.pre("save", async function (next) {
  if (!this.isModified("password") || !this.password) return next();
  // Prevent double-hashing if password is already a valid bcrypt hash
  if (this.password.startsWith("$2a$") || this.password.startsWith("$2b$")) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password.trim(), salt);
  next();
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  const hash = this.password || this.passwordHash;
  if (!hash || !enteredPassword) return false;
  return await bcrypt.compare(enteredPassword, hash);
};

userSchema.methods.comparePassword = async function (enteredPassword) {
  const hash = this.password || this.passwordHash;
  if (!hash || !enteredPassword) return false;
  return await bcrypt.compare(enteredPassword, hash);
};

const User = mongoose.model("User", userSchema);
module.exports = User;
