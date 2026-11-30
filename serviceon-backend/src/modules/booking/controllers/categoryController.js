const Category = require("../models/Category");

// GET /categories — List all active categories (public)
const getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ active: true }).sort({ createdAt: 1 });
    res.status(200).json({ categories });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /categories/all — List ALL categories including inactive (Admin/Ops)
const getAllCategoriesAdmin = async (req, res) => {
  try {
    const categories = await Category.find().sort({ createdAt: 1 });
    res.status(200).json({ categories });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /categories — Create category (Admin only)
const createCategory = async (req, res) => {
  try {
    const { name, slug, description, imageUrl, iconName, defaultDiscountPercent } = req.body;

    const existing = await Category.findOne({ slug: slug.toLowerCase() });
    if (existing) return res.status(400).json({ message: "Category slug already exists." });

    const category = await Category.create({
      name,
      slug: slug.toLowerCase(),
      description,
      imageUrl,
      iconName: iconName || "Sparkles",
      defaultDiscountPercent: defaultDiscountPercent || 20,
    });

    res.status(201).json({ message: "Category created.", category });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /categories/:id — Update category, image, or discount (Admin only)
const updateCategory = async (req, res) => {
  try {
    const category = await Category.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!category) return res.status(404).json({ message: "Category not found." });
    res.status(200).json({ message: "Category updated.", category });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// DELETE /categories/:id — Soft delete category (Admin only)
const deleteCategory = async (req, res) => {
  try {
    const category = await Category.findByIdAndUpdate(
      req.params.id,
      { active: false },
      { new: true }
    );
    if (!category) return res.status(404).json({ message: "Category not found." });
    res.status(200).json({ message: "Category deactivated.", category });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  getCategories,
  getAllCategoriesAdmin,
  createCategory,
  updateCategory,
  deleteCategory,
};
