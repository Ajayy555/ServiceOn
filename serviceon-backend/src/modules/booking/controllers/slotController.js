const Slot = require("../models/Slot");
const SlotConfig = require("../models/SlotConfig");
const Service = require("../models/Service");
const Category = require("../models/Category");
const redisClient = require("../../../config/redis");
const { getIO } = require("../../../config/socket");

// Redis key for slot locks: "slot-lock:<slotId>"
// Value = userId who locked it | TTL = 5 minutes
const SLOT_LOCK_TTL = 5 * 60; // 300 seconds
const lockKey = (slotId) => `slot-lock:${slotId}`;

const DEFAULT_TIME_SLOTS = ["09:00 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM", "07:00 PM"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// GET /slots?serviceId=X&date=Y — list available slots with real-time lock status
const getSlots = async (req, res) => {
  try {
    const { serviceId, date } = req.query;
    if (!serviceId || !date) {
      return res.status(400).json({ message: "serviceId and date are required query params." });
    }

    const slotDate = new Date(date);

    // Find all MongoDB-level available slots for this service+date
    let slots = await Slot.find({
      serviceId,
      date: slotDate,
      status: "available",
    });

    // Auto-replenish: If no available slots exist for this date, seed default time slots automatically
    if (slots.length === 0) {
      // Try to use SlotConfig for this service+dayOfWeek first
      const dayOfWeek = slotDate.getDay();
      const config = await SlotConfig.findOne({ serviceId, dayOfWeek, active: true });
      const timesToUse = config ? config.timeSlots : DEFAULT_TIME_SLOTS;

      const newSlots = timesToUse.map((time) => ({
        serviceId,
        date: slotDate,
        time,
        status: "available",
        capacity: config?.slotCapacity || 5,
        bookedCount: 0,
      }));
      slots = await Slot.insertMany(newSlots);
    }

    // For each slot, check if it's temporarily locked in Redis
    const slotsWithLockStatus = await Promise.all(
      slots.map(async (slot) => {
        let lockedBy = null;
        try {
          lockedBy = await redisClient.get(lockKey(slot._id));
        } catch (err) {
          // Redis unavailable — treat all slots as unlocked
        }
        return {
          ...slot.toObject(),
          realTimeStatus: lockedBy ? "locked" : "available",
          isLockedByMe: lockedBy === req.user?.userId?.toString(),
        };
      })
    );

    res.status(200).json({ slots: slotsWithLockStatus });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /slots/:id/lock — customer locks a slot during checkout (5 min window)
const lockSlot = async (req, res) => {
  try {
    const { id: slotId } = req.params;
    const userId = req.user.userId.toString();

    // Check if slot exists and is available in MongoDB
    const slot = await Slot.findOne({ _id: slotId, status: "available" });
    if (!slot) {
      return res.status(404).json({ message: "Slot not found or already booked." });
    }

    // Check Redis — is it locked by someone else?
    let existingLock = null;
    try {
      existingLock = await redisClient.get(lockKey(slotId));
      if (existingLock && existingLock !== userId) {
        return res.status(409).json({
          message: "This slot is temporarily held by another user. Please try a different time.",
        });
      }
      // If lock is held by the same user, renew it. Otherwise set with NX.
      if (existingLock === userId) {
        await redisClient.set(lockKey(slotId), userId, "EX", SLOT_LOCK_TTL);
      } else {
        await redisClient.set(lockKey(slotId), userId, "EX", SLOT_LOCK_TTL, "NX");
      }
    } catch (redisErr) {
      // Redis unavailable — allow lock to proceed without Redis (no locking protection)
      console.warn("Slot lock skipped (Redis unavailable):", redisErr.message);
    }

    // Emit real-time slot lock event to all connected clients
    try {
      getIO().emit("slot:locked", { slotId, lockedBy: userId });
    } catch (e) {}

    res.status(200).json({
      message: "Slot locked for 5 minutes. Complete your booking before it expires.",
      slotId,
      expiresInSeconds: SLOT_LOCK_TTL,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// DELETE /slots/:id/lock — release lock (on payment cancel or explicit release)
const unlockSlot = async (req, res) => {
  try {
    const { id: slotId } = req.params;
    const userId = req.user.userId.toString();

    try {
      const existingLock = await redisClient.get(lockKey(slotId));
      if (existingLock !== userId) {
        return res.status(403).json({ message: "You don't hold the lock on this slot." });
      }
      await redisClient.del(lockKey(slotId));
    } catch (redisErr) {
      console.warn("Slot unlock skipped (Redis unavailable):", redisErr.message);
    }

    try {
      getIO().emit("slot:unlocked", { slotId });
    } catch (e) {}

    res.status(200).json({ message: "Slot lock released." });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /slots — admin creates a single slot
const createSlot = async (req, res) => {
  try {
    const { serviceId, date, time } = req.body;
    const slot = await Slot.create({ serviceId, date, time });
    res.status(201).json({ message: "Slot created.", slot });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /slots/bulk — admin creates multiple slots at once (legacy)
const createBulkSlots = async (req, res) => {
  try {
    const { startDate, daysCount = 7, categorySlug } = req.body;

    if (!startDate) {
      return res.status(400).json({ message: "startDate is required." });
    }

    // Find all services (optionally filtered by category slug)
    let serviceFilter = { active: true };
    if (categorySlug && categorySlug !== "all") {
      serviceFilter.category = categorySlug;
    }
    const services = await Service.find(serviceFilter);

    if (services.length === 0) {
      return res.status(404).json({ message: "No active services found for the given category." });
    }

    const start = new Date(startDate);
    let totalCreated = 0;
    const created = [];

    for (const service of services) {
      for (let d = 0; d < daysCount; d++) {
        const date = new Date(start);
        date.setDate(start.getDate() + d);
        const dayOfWeek = date.getDay();

        // Check if there's a SlotConfig for this service+day
        const config = await SlotConfig.findOne({ serviceId: service._id, dayOfWeek, active: true });
        const timesToUse = config ? config.timeSlots : DEFAULT_TIME_SLOTS;

        // Only create slots that don't already exist
        for (const time of timesToUse) {
          const existing = await Slot.findOne({
            serviceId: service._id,
            date: { $gte: new Date(date.toDateString()), $lt: new Date(new Date(date.toDateString()).getTime() + 86400000) },
            time,
          });
          if (!existing) {
            created.push({
              serviceId: service._id,
              date,
              time,
              status: "available",
              capacity: config?.slotCapacity || 5,
              bookedCount: 0,
            });
            totalCreated++;
          }
        }
      }
    }

    if (created.length > 0) {
      await Slot.insertMany(created);
    }

    res.status(201).json({
      message: `${totalCreated} slots created across ${services.length} services for ${daysCount} days.`,
      totalCreated,
      servicesUpdated: services.length,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// ── SLOT CONFIG CRUD ────────────────────────────────────────────────────────

// GET /slots/config?serviceId=X — get all slot configs for a service (or all services)
const getSlotConfigs = async (req, res) => {
  try {
    const { serviceId } = req.query;
    const filter = serviceId ? { serviceId } : {};
    const configs = await SlotConfig.find(filter)
      .populate("serviceId", "name category")
      .sort({ serviceId: 1, dayOfWeek: 1 });

    // Group by serviceId for easy frontend consumption
    const grouped = {};
    for (const cfg of configs) {
      const svcId = cfg.serviceId?._id?.toString() || cfg.serviceId?.toString();
      if (!grouped[svcId]) {
        grouped[svcId] = {
          serviceId: svcId,
          serviceName: cfg.serviceId?.name,
          category: cfg.serviceId?.category,
          days: {},
        };
      }
      grouped[svcId].days[cfg.dayOfWeek] = {
        configId: cfg._id,
        dayName: DAY_NAMES[cfg.dayOfWeek],
        timeSlots: cfg.timeSlots,
        slotCapacity: cfg.slotCapacity,
        active: cfg.active,
      };
    }

    res.status(200).json({ configs, grouped: Object.values(grouped) });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /slots/config — create or update slot config for a service+day
const upsertSlotConfig = async (req, res) => {
  try {
    const { serviceId, dayOfWeek, timeSlots, slotCapacity, active } = req.body;

    if (!serviceId || dayOfWeek === undefined || !timeSlots?.length) {
      return res.status(400).json({ message: "serviceId, dayOfWeek, and timeSlots are required." });
    }

    const config = await SlotConfig.findOneAndUpdate(
      { serviceId, dayOfWeek },
      { timeSlots, slotCapacity: slotCapacity || 5, active: active !== false },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(200).json({
      message: `Slot config saved for ${DAY_NAMES[dayOfWeek]}.`,
      config,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// DELETE /slots/config/:id — remove a slot config
const deleteSlotConfig = async (req, res) => {
  try {
    await SlotConfig.findByIdAndDelete(req.params.id);
    res.status(200).json({ message: "Slot config removed." });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /slots/generate-from-config — generate actual Slot docs from SlotConfig for next N days
const generateFromConfig = async (req, res) => {
  try {
    const { serviceId, daysCount = 14, startDate } = req.body;

    if (!serviceId) {
      return res.status(400).json({ message: "serviceId is required." });
    }

    const configs = await SlotConfig.find({ serviceId, active: true });
    if (configs.length === 0) {
      return res.status(404).json({ message: "No active slot configs found for this service. Please set up a weekly schedule first." });
    }

    const start = startDate ? new Date(startDate) : new Date();
    let totalCreated = 0;

    for (let d = 0; d < daysCount; d++) {
      const date = new Date(start);
      date.setDate(start.getDate() + d);
      const dayOfWeek = date.getDay();

      const config = configs.find((c) => c.dayOfWeek === dayOfWeek);
      if (!config) continue; // No config for this day of week — skip

      for (const time of config.timeSlots) {
        const dateStart = new Date(date.toDateString());
        const dateEnd = new Date(dateStart.getTime() + 86400000);
        const existing = await Slot.findOne({ serviceId, date: { $gte: dateStart, $lt: dateEnd }, time });
        if (!existing) {
          await Slot.create({
            serviceId,
            date,
            time,
            status: "available",
            capacity: config.slotCapacity || 5,
            bookedCount: 0,
          });
          totalCreated++;
        }
      }
    }

    res.status(201).json({
      message: `Generated ${totalCreated} new slots from weekly config for the next ${daysCount} days.`,
      totalCreated,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  getSlots,
  lockSlot,
  unlockSlot,
  createSlot,
  createBulkSlots,
  getSlotConfigs,
  upsertSlotConfig,
  deleteSlotConfig,
  generateFromConfig,
};
