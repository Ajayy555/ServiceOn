const Service = require("../models/Service");

// GET /services — list all active services
const getServices = async (req, res) => {
  try {
    const services = await Service.find({ active: true });
    res.status(200).json({ services });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /services/:id — single service details
const getServiceById = async (req, res) => {
  try {
    const service = await Service.findById(req.params.id);
    if (!service) return res.status(404).json({ message: "Service not found." });
    res.status(200).json({ service });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /services — create service (admin only)
const createService = async (req, res) => {
  try {
    const { name, description, basePrice, commissionPercent, category } = req.body;
    const service = await Service.create({ name, description, basePrice, commissionPercent, category });
    res.status(201).json({ message: "Service created.", service });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /services/:id — update service (admin only)
const updateService = async (req, res) => {
  try {
    const service = await Service.findByIdAndUpdate(req.params.id, req.body, {
      new: true,           // return updated doc, not old
      runValidators: true, // run schema validators on the updated fields
    });
    if (!service) return res.status(404).json({ message: "Service not found." });
    res.status(200).json({ message: "Service updated.", service });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// DELETE /services/:id — soft delete: set active=false (admin only)
// We never hard-delete services — existing bookings still reference them
const deleteService = async (req, res) => {
  try {
    const service = await Service.findByIdAndUpdate(
      req.params.id,
      { active: false },
      { new: true }
    );
    if (!service) return res.status(404).json({ message: "Service not found." });
    res.status(200).json({ message: "Service deactivated.", service });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = { getServices, getServiceById, createService, updateService, deleteService };
