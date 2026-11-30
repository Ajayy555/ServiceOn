const User = require("../modules/auth/models/User");
const Booking = require("../modules/booking/models/Booking");
const { getDistanceKm } = require("./geoUtils");
const { getIO } = require("../config/socket");

const ASSIGNMENT_RADIUS_KM = 30; // FRD: 30km radius for auto-assignment

/**
 * findNearestAvailableStaff
 *
 * Queries MongoDB for all staff matching the service category + availability,
 * then uses Haversine to find those within 30km, sorted nearest first.
 *
 * @param {string} serviceCategory - e.g. "cleaning", "cooking"
 * @param {number} bookingLat      - Customer's address latitude
 * @param {number} bookingLng      - Customer's address longitude
 * @param {string[]} excludeIds    - Staff IDs already tried (from assignmentAttempts)
 * @returns {object[]} Sorted array of { staff, distanceKm }
 */
const findNearestAvailableStaff = async (
  serviceCategory,
  bookingLat,
  bookingLng,
  excludeIds = []
) => {
  // Step 1: DB query — get all potentially matching staff
  // We pull all matching staff into memory, then do Haversine in JS.
  // For v1 with a small staff pool this is fine.
  // Future: replace with MongoDB $geoNear aggregation for large scale.
  const candidates = await User.find({
    role: "staff",
    specialization: serviceCategory,        // array field — Mongoose checks if value is IN array
    isAvailable: true,
    _id: { $nin: excludeIds },              // skip staff who already rejected
    "location.coordinates": { $ne: [0, 0] }, // skip staff with no location set
  });

  // Step 2: Calculate distance for each candidate + filter to 30km radius
  const withinRadius = candidates
    .map((staff) => {
      // GeoJSON stores [longitude, latitude] — note the swap!
      const [staffLng, staffLat] = staff.location.coordinates;
      const distanceKm = getDistanceKm(bookingLat, bookingLng, staffLat, staffLng);
      return { staff, distanceKm };
    })
    .filter(({ distanceKm }) => distanceKm <= ASSIGNMENT_RADIUS_KM);

  // Step 3: Sort by distance — nearest first
  withinRadius.sort((a, b) => a.distanceKm - b.distanceKm);

  return withinRadius; // array of { staff, distanceKm }, nearest first
};

/**
 * runAutoAssignment
 *
 * The main assignment orchestrator. Called right after a booking is created.
 *
 * Finds the nearest available staff → records the attempt → marks them
 * as "notified" (jobStatus stays "unassigned" until staff accepts).
 *
 * Phase 5 will add: Socket.IO event + FCM push to the staff member here.
 * For now: just DB updates + console log to simulate notification.
 *
 * @param {string} bookingId
 * @returns {object} { assigned: bool, staffId?, distanceKm?, reason? }
 */
const runAutoAssignment = async (bookingId) => {
  const booking = await Booking.findById(bookingId).populate("serviceId");
  if (!booking) return { assigned: false, reason: "Booking not found" };

  const { lat, lng } = booking.address;
  const category = booking.serviceId.category;

  // Get IDs of staff already tried (from previous assignment attempts)
  const alreadyTriedIds = booking.assignmentAttempts
    .map((a) => a.staffId)
    .filter(Boolean);

  // Find nearest available, excluding already-tried staff
  const candidates = await findNearestAvailableStaff(
    category,
    lat,
    lng,
    alreadyTriedIds
  );

  if (candidates.length === 0) {
    // No staff within radius — update booking to "unassigned" (already is, just log)
    await Booking.findByIdAndUpdate(bookingId, { jobStatus: "unassigned" });
    console.log(
      `⚠️  No available staff found within ${ASSIGNMENT_RADIUS_KM}km for booking ${bookingId}`
    );
    return {
      assigned: false,
      reason: `No available ${category} staff within ${ASSIGNMENT_RADIUS_KM}km`,
    };
  }

  const { staff, distanceKm } = candidates[0]; // nearest staff

  // Calculate what staff will earn (for transparency in their notification)
  const staffEarns = booking.staffPayoutAmount;
  const platformFee = booking.customerPaidAmount - staffEarns;

  // Record this assignment attempt in the booking's audit trail
  await Booking.findByIdAndUpdate(bookingId, {
    assignedStaffId: staff._id,
    jobStatus: "assigned",
    $push: {
      assignmentAttempts: {
        staffId: staff._id,
        offeredAt: new Date(),
        response: "pending", // staff hasn't responded yet
      },
    },
  });

  // Emit real-time Socket events
  try {
    const io = getIO();
    // 1. Notify specific staff room with job offer details
    io.to(`staff:${staff._id}`).emit("job:assigned", {
      bookingId,
      serviceName: booking.serviceId.name,
      customerAddress: booking.address.text,
      scheduledDate: booking.slotId,
      distanceKm,
      staffEarns,
      platformFee,
    });

    // Create persistent Notification record
    const { createNotification } = require("../modules/notification/controllers/notificationController");
    await createNotification({
      userId: staff._id,
      title: "New Job Assigned 🛠️",
      message: `You have been assigned to: ${booking.serviceId.name}. Please accept or decline within 4 hours.`,
      type: "job_assigned",
      data: { bookingId: booking._id },
    });

    // 2. Notify admin dashboard of live booking update
    io.to("admin").emit("booking:update", {
      bookingId,
      jobStatus: "assigned",
      assignedStaff: staff.name,
    });
  } catch (e) {
    console.error("Socket / Notification error in runAutoAssignment:", e.message);
  }

  console.log(`✅ Auto-assigned booking ${bookingId} to staff ${staff.name}`);
  console.log(
    `   Distance: ${distanceKm}km | Staff earns: ₹${staffEarns} | Platform fee: ₹${platformFee}`
  );

  return {
    assigned: true,
    staffId: staff._id,
    staffName: staff.name,
    distanceKm,
    staffEarns,
    platformFee,
  };
};

/**
 * handleStaffResponse
 *
 * Called when staff accepts or rejects a job offer.
 *
 * Accept → booking confirmed with this staff member
 * Reject → record rejection → try next nearest staff via runAutoAssignment
 *
 * @param {string} bookingId
 * @param {string} staffId
 * @param {"accepted"|"rejected"} response
 */
const handleStaffResponse = async (bookingId, staffId, response) => {
  const booking = await Booking.findById(bookingId);
  if (!booking) throw new Error("Booking not found");

  // Update the attempt record with staff's response
  await Booking.findOneAndUpdate(
    { _id: bookingId, "assignmentAttempts.staffId": staffId },
    {
      $set: {
        "assignmentAttempts.$.response": response,
        "assignmentAttempts.$.respondedAt": new Date(),
      },
    }
  );

  if (response === "accepted") {
    // Staff accepted — mark them as busy until job completes
    await User.findByIdAndUpdate(staffId, { isAvailable: false });
    await Booking.findByIdAndUpdate(bookingId, { jobStatus: "accepted" });
    console.log(`✅ Staff ${staffId} accepted booking ${bookingId}`);
    return { success: true, status: "accepted" };
  }

  if (response === "rejected") {
    // Staff rejected — try the next nearest staff
    console.log(
      `⚠️  Staff ${staffId} rejected booking ${bookingId} — trying next candidate...`
    );

    // Temporarily unmark this staff as assigned so they can take other jobs
    await Booking.findByIdAndUpdate(bookingId, {
      assignedStaffId: null,
      jobStatus: "unassigned",
    });

    // Re-run auto assignment — it will exclude all already-tried staff
    const result = await runAutoAssignment(bookingId);

    if (!result.assigned) {
      // All nearby staff rejected or unavailable — needs admin attention
      await Booking.findByIdAndUpdate(bookingId, { jobStatus: "rejected" });
      console.log(
        `🚨 Booking ${bookingId} needs admin attention — all nearby staff rejected/unavailable`
      );
    }

    return { success: true, status: "rejected", nextAttempt: result };
  }
};

const SLA_EXPIRATION_MS = 4 * 60 * 60 * 1000; // 4 hours

const checkStaffSLAExpirations = async () => {
  try {
    const cutoffTime = new Date(Date.now() - SLA_EXPIRATION_MS);

    // Find assigned jobs unaccepted past 4 hours
    const expiredBookings = await Booking.find({
      jobStatus: "assigned",
      updatedAt: { $lt: cutoffTime },
    }).populate("assignedStaffId", "name");

    for (const booking of expiredBookings) {
      const prevStaffName = booking.assignedStaffId?.name || "Assigned Partner";
      booking.jobStatus = "unassigned";
      booking.assignedStaffId = null;
      booking.slaExpired = true;
      booking.slaExpiredAt = new Date();
      booking.lastAssignedStaffName = prevStaffName;
      await booking.save();

      // Create persistent Notification records for Admin and Ops
      try {
        const adminsAndOps = await User.find({ role: { $in: ["admin", "ops"] } });
        const { createNotification } = require("../modules/notification/controllers/notificationController");
        for (const admin of adminsAndOps) {
          await createNotification({
            userId: admin._id,
            title: "🚨 SLA Violation Alert",
            message: `Staff ${prevStaffName} failed to accept booking ${booking._id.toString().slice(-8)} within 4 hours. Job reverted to unassigned queue.`,
            type: "sla_expired",
            data: { bookingId: booking._id },
          });
        }
      } catch (err) {
        console.error("Error creating SLA notification:", err.message);
      }

      try {
        const io = getIO();
        io.to("admin").emit("job:sla_expired", {
          bookingId: booking._id,
          lastStaffName: prevStaffName,
          message: `Staff ${prevStaffName} failed to accept within 4 hours. Job moved to SLA Expired section for Admin reassignment.`,
        });
      } catch (e) {}
    }
  } catch (err) {
    console.error("SLA Check Error:", err.message);
  }
};

module.exports = { runAutoAssignment, handleStaffResponse, findNearestAvailableStaff, checkStaffSLAExpirations };
