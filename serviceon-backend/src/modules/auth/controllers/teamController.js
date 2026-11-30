const User = require("../models/User");

// GET /auth/team — List all internal team members (Admin/Ops)
const getTeamMembers = async (req, res) => {
  try {
    const teamMembers = await User.find({ role: { $ne: "customer" } })
      .select("-password")
      .sort({ createdAt: -1 });

    res.status(200).json({ teamMembers });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /auth/team — Admin creates new staff/team member
const createTeamMember = async (req, res) => {
  try {
    const { name, email, password, phone, role, permissions, specialization } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    if (password.trim().length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: cleanEmail });
    if (existing) {
      return res.status(400).json({ message: "User with this email already exists." });
    }

    const user = new User({
      name: name.trim(),
      email: cleanEmail,
      password: password.trim(),
      phone: phone ? phone.trim() : "",
      role: role || "staff",
      permissions: permissions || ["manage_bookings"],
      specialization: specialization || ["cleaning"],
      isAvailable: true,
      location: { type: "Point", coordinates: [76.7794, 30.7333] },
    });

    await user.save();

    res.status(201).json({
      message: "Team member created successfully.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        permissions: user.permissions,
        specialization: user.specialization,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /auth/team/:id — Admin updates staff/team member (specialization, availability, permissions, cash settlement)
const updateTeamMember = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, role, permissions, specialization, isAvailable, settleCash } = req.body;

    const updateFields = {};
    if (name) updateFields.name = name;
    if (phone) updateFields.phone = phone;
    if (role) updateFields.role = role;
    if (permissions) updateFields.permissions = permissions;
    if (specialization) updateFields.specialization = specialization;
    if (typeof isAvailable === "boolean") updateFields.isAvailable = isAvailable;

    // Reset cash collected on settlement
    if (settleCash === true) {
      updateFields.cashCollected = 0;
    }

    const user = await User.findByIdAndUpdate(id, updateFields, {
      new: true,
      runValidators: true,
    }).select("-password");

    if (!user) return res.status(404).json({ message: "Team member not found." });

    res.status(200).json({ message: "Team member updated.", user });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// DELETE /auth/team/:id — Deactivate team member (Admin only)
const deleteTeamMember = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findByIdAndUpdate(id, { active: false, isAvailable: false }, { new: true });
    if (!user) return res.status(404).json({ message: "Team member not found." });

    res.status(200).json({ message: "Team member deactivated.", user });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /auth/team/:id/reset-password — Admin resets password for any team member
const resetTeamMemberPassword = async (req, res) => {
  try {
    const { id } = req.params;
    const { newPassword } = req.body;

    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "Team member not found." });

    user.password = newPassword; // Pre-save hook hashes user.password automatically
    await user.save();

    res.status(200).json({ message: `Password reset successfully for ${user.name}.` });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  getTeamMembers,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember,
  resetTeamMemberPassword,
};
