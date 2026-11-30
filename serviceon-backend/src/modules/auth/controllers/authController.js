const User = require("../models/User");
const {
  generateAccessToken,
  generateRefreshToken,
  storeRefreshToken,
  getStoredRefreshToken,
  deleteRefreshToken,
  verifyRefreshToken,
  setCookies,
  clearCookies,
} = require("../../../utils/token"); // ← 3 levels up: controllers→auth→modules→src

// POST /auth/register
const register = async (req, res) => {
  try {
    const { name, email, password, phone, role, specialization, location, addresses } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) return res.status(400).json({ message: "Email already in use." });

    const user = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password.trim(), // Pre-save hook in User.js hashes this
      phone: phone || "",
      role: role || "customer",
      specialization: specialization || [],
      addresses: addresses || [],
      location: location || { type: "Point", coordinates: [76.7794, 30.7333] },
    });

    await user.save();

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    await storeRefreshToken(user._id.toString(), refreshToken);
    setCookies(res, accessToken, refreshToken);

    res.status(201).json({
      message: "Registration successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /auth/login
const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ message: "Email and password are required." });

    const cleanEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: cleanEmail });
    if (!user) return res.status(401).json({ message: "Invalid credentials." });

    const isMatch = await user.comparePassword(password.trim());
    if (!isMatch) return res.status(401).json({ message: "Invalid credentials." });

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    await storeRefreshToken(user._id.toString(), refreshToken);
    setCookies(res, accessToken, refreshToken);

    res.status(200).json({
      message: "Login successful.",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        addresses: user.addresses,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /auth/refresh — silent token refresh using refresh token cookie
// Includes token rotation: each refresh issues a brand new refresh token
const refresh = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (!token) return res.status(401).json({ message: "No refresh token provided." });

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      return res.status(401).json({ message: "Invalid or expired refresh token." });
    }

    // Check Redis for revocation — if Redis is down (null returned), we trust the JWT signature
    // If Redis has a different token stored, it was rotated — reject
    const storedToken = await getStoredRefreshToken(decoded.userId);
    if (storedToken !== null && storedToken !== token) {
      return res.status(401).json({ message: "Refresh token revoked. Please log in again." });
    }

    const user = await User.findById(decoded.userId);
    if (!user) return res.status(401).json({ message: "User not found." });

    // Rotate: overwrite old refresh token in Redis + set new cookies
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken(user);
    await storeRefreshToken(user._id.toString(), newRefreshToken);
    setCookies(res, newAccessToken, newRefreshToken);

    res.status(200).json({ message: "Tokens refreshed." });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /auth/logout — delete from Redis + clear cookies
const logout = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;
    if (token) {
      try {
        const decoded = verifyRefreshToken(token);
        await deleteRefreshToken(decoded.userId);
      } catch { /* already invalid */ }
    }
    clearCookies(res);
    res.status(200).json({ message: "Logged out successfully." });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /auth/me — returns current user (protected by middleware)
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user) return res.status(404).json({ message: "User not found." });
    res.status(200).json({ user });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = { register, login, refresh, logout, getMe };
