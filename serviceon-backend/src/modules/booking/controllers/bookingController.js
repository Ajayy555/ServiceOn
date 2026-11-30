const Booking = require("../models/Booking");
const Slot = require("../models/Slot");
const Service = require("../models/Service");
const Review = require("../models/Review");
const User = require("../../auth/models/User");
const redisClient = require("../../../config/redis");
const { runAutoAssignment, handleStaffResponse } = require("../../../utils/assignmentEngine");
const { getIO } = require("../../../config/socket");

const lockKey = (slotId) => `slot-lock:${slotId}`;

// POST /bookings — create a booking
// Flow: validate lock → calculate price → create booking → mark slot booked
const createBooking = async (req, res) => {
  try {
    const { serviceId, slotId, address, paymentMode } = req.body;
    const userId = req.user.userId;

    // 1. Verify slot exists in MongoDB
    let slot = await Slot.findById(slotId);
    if (!slot) {
      return res.status(404).json({ message: "Slot not found." });
    }

    if (slot.status !== "available" && slot.bookedCount >= slot.capacity) {
      return res.status(409).json({ message: "Slot is fully booked. Please select another time slot." });
    }

    // Auto-mark slot available if capacity remains
    if (slot.status !== "available" && slot.bookedCount < slot.capacity) {
      slot.status = "available";
      await slot.save();
    }

    // 2. Check Redis lock — if held by someone else, return 409
    const lock = await redisClient.get(lockKey(slotId));
    if (lock && lock !== userId.toString()) {
      return res.status(409).json({
        message: "This slot is temporarily held by another user. Please try a different slot.",
      });
    }

    // 3. Set/Renew Redis lock for this user during booking processing
    await redisClient.set(lockKey(slotId), userId.toString(), "EX", 300);

    // 3. Get service for pricing
    const service = await Service.findById(serviceId);
    if (!service || !service.active) {
      return res.status(404).json({ message: "Service not found or inactive." });
    }

    // 4. Calculate prices using service's dynamic discountPercent
    // Online payment → uses service.discountPercent (e.g. 10%, 15%, 20%, 25%)
    // COD           → 0% discount
    const discountApplied = paymentMode === "online" ? (service.discountPercent || 20) : 0;
    const customerPaidAmount =
      service.basePrice - (service.basePrice * discountApplied) / 100;

    // Staff earns base price minus platform commission
    // Note: commission applies to BASE price, not discounted price
    const staffPayoutAmount =
      service.basePrice - (service.basePrice * service.commissionPercent) / 100;

    // 5. Create booking record (paymentStatus pending until Stripe confirms — Phase 3)
    const booking = await Booking.create({
      userId,
      serviceId,
      slotId,
      address,
      paymentMode,
      discountApplied,
      customerPaidAmount,
      staffPayoutAmount,
      // COD → payment is "pending" (collected on delivery)
      // Online → also "pending" until Stripe webhook confirms (Phase 3)
      paymentStatus: "pending",
      jobStatus: "unassigned",
    });

    // 6. Mark slot as booked in MongoDB + delete Redis lock
    await Slot.findByIdAndUpdate(slotId, { status: "booked" });
    await redisClient.del(lockKey(slotId));

    // 7. Trigger auto-assignment (async — don't await, so booking response is instant)
    // COD bookings assign immediately. Online bookings also assign here;
    // payment confirmation (Phase 3 webhook) can re-trigger if needed.
    runAutoAssignment(booking._id.toString()).catch((err) =>
      console.error("Auto-assignment error:", err.message)
    );

    res.status(201).json({
      message: "Booking created. Staff assignment in progress.",
      booking,
      priceSummary: {
        basePrice: service.basePrice,
        discountApplied: `${discountApplied}%`,
        customerPays: customerPaidAmount,
        staffEarns: staffPayoutAmount,
        platformCommission: service.commissionPercent,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /bookings — List bookings (filtered by role) with customer concern highlights
const getBookings = async (req, res) => {
  try {
    const { role, userId } = req.user;
    let filter = {};

    if (role === "customer") {
      filter.userId = userId;
    } else if (role === "staff") {
      filter.assignedStaffId = userId;
    }
    // Admin, Ops, Support see all bookings

    const rawBookings = await Booking.find(filter)
      .populate("serviceId", "name basePrice discountPercent category imageUrl description")
      .populate("slotId", "date time")
      .populate("userId", "name email phone")
      .populate("assignedStaffId", "name email phone specialization isAvailable cashCollected")
      .sort({ createdAt: -1 });

    const Ticket = require("../../support/models/Ticket");
    const bookings = await Promise.all(
      rawBookings.map(async (b) => {
        const ticketCount = await Ticket.countDocuments({ bookingId: b._id, status: { $ne: "closed" } });
        return {
          ...b.toObject(),
          hasActiveConcern: ticketCount > 0,
          activeTicketCount: ticketCount,
        };
      })
    );

    res.status(200).json({ bookings });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /bookings/unassigned — admin queue of bookings needing attention
// This is the "Needs Attention" section described in FRD 5.2.4
const getUnassignedBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({
      jobStatus: { $in: ["unassigned", "rejected"] },
    })
      .populate("serviceId", "name category")
      .populate("slotId", "date time")
      .sort({ createdAt: 1 }); // oldest first — most urgent at top

    res.status(200).json({ count: bookings.length, bookings });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /bookings/:id — single booking detail
const getBookingById = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate("serviceId")
      .populate("slotId");

    if (!booking) return res.status(404).json({ message: "Booking not found." });

    // Customers can only see their own booking
    if (
      req.user.role === "customer" &&
      booking.userId.toString() !== req.user.userId.toString()
    ) {
      return res.status(403).json({ message: "Access denied." });
    }

    res.status(200).json({ booking });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /bookings/:id/status — update job status
const updateJobStatus = async (req, res) => {
  try {
    const { jobStatus } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found." });

    booking.jobStatus = jobStatus;

    // If job is completed and payment mode is COD, add cash collected to staff balance
    if (jobStatus === "completed" && booking.paymentMode === "cod" && booking.assignedStaffId) {
      await User.findByIdAndUpdate(booking.assignedStaffId, {
        $inc: { cashCollected: booking.customerPaidAmount },
      });
    }

    await booking.save();

    // Broadcast Socket.IO update
    try {
      const io = getIO();
      io.to(`booking:${booking._id}`).emit("booking:update", { bookingId: booking._id, jobStatus });
      io.to(`user:${booking.userId}`).emit("booking:update", { bookingId: booking._id, jobStatus });
    } catch (e) {}

    res.status(200).json({ message: "Job status updated.", booking });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /bookings/:id/payment-status — called by payment module after Stripe webhook
const updatePaymentStatus = async (req, res) => {
  try {
    const { paymentStatus, stripeSessionId } = req.body;
    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { paymentStatus, ...(stripeSessionId && { stripeSessionId }) },
      { new: true }
    );
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    res.status(200).json({ message: "Payment status updated.", booking });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /bookings/:id/respond — Staff accepts or declines an assigned job
const staffRespond = async (req, res) => {
  try {
    const { response } = req.body; // "accepted" or "rejected"
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found." });

    if (booking.assignedStaffId?.toString() !== req.user.userId.toString()) {
      return res.status(403).json({ message: "You are not assigned to this booking." });
    }

    const io = getIO();

    if (response === "accepted") {
      booking.jobStatus = "accepted";
      await booking.save();

      try {
        io.to("admin").emit("booking:update", { bookingId: booking._id, status: "accepted" });
        io.to(`user:${booking.userId}`).emit("booking:update", { bookingId: booking._id, status: "accepted" });
      } catch (e) {}

      return res.status(200).json({ message: "Job accepted!", booking });
    } else if (response === "rejected" || response === "declined") {
      const prevStaffId = booking.assignedStaffId;
      booking.jobStatus = "unassigned";
      booking.assignedStaffId = null;
      await booking.save();

      // Alert Admin Dashboard live via Socket.IO + Persistent notifications
      try {
        io.to("admin").emit("job:declined", {
          bookingId: booking._id,
          declinedByStaffId: prevStaffId,
          message: "A staff member declined a job assignment. Immediate reassignment required.",
        });

        const adminsAndOps = await User.find({ role: { $in: ["admin", "ops"] } });
        const { createNotification } = require("../../notification/controllers/notificationController");
        const prevStaff = await User.findById(prevStaffId);
        const staffName = prevStaff ? prevStaff.name : "A staff member";
        for (const admin of adminsAndOps) {
          await createNotification({
            userId: admin._id,
            title: "⚠️ Job Declined",
            message: `${staffName} declined assignment for booking ${booking._id.toString().slice(-8)}. Needs immediate reassignment.`,
            type: "job_declined",
            data: { bookingId: booking._id },
          });
        }
      } catch (e) {
        console.error("Socket/Notification error in staffRespond decline:", e.message);
      }

      return res.status(200).json({
        message: "Job declined. Reverting to unassigned queue for Admin reassignment.",
        booking,
      });
    }

    res.status(400).json({ message: "Invalid response action." });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /bookings/:id/assign — admin manually assigns any staff (overrides 30km rule)
// Used for the "Needs Attention" queue when auto-assignment fails
// Body: { staffId }
const manualAssign = async (req, res) => {
  try {
    const { staffId } = req.body;
    if (!staffId) return res.status(400).json({ message: "staffId is required." });

    const booking = await Booking.findById(req.params.id).populate("serviceId");
    if (!booking) return res.status(404).json({ message: "Booking not found." });

    const staff = await User.findOne({ _id: staffId, role: "staff" });
    if (!staff) return res.status(404).json({ message: "Staff member not found." });

    // Record manual assignment attempt
    await Booking.findByIdAndUpdate(req.params.id, {
      assignedStaffId: staffId,
      jobStatus: "assigned",
      $push: {
        assignmentAttempts: {
          staffId,
          offeredAt: new Date(),
          response: "pending",
        },
      },
    });

    // Notify staff via Socket.IO + Notification
    try {
      const io = getIO();
      io.to(`staff:${staffId}`).emit("job:assigned", {
        bookingId: booking._id,
        serviceName: booking.serviceId.name,
        customerAddress: booking.address.text,
        scheduledDate: booking.slotId,
      });

      const { createNotification } = require("../../notification/controllers/notificationController");
      await createNotification({
        userId: staffId,
        title: "Manual Job Assignment 🛠️",
        message: `Admin manually assigned you to: ${booking.serviceId.name}. Please accept or decline immediately.`,
        type: "job_assigned",
        data: { bookingId: booking._id },
      });
    } catch (e) {
      console.error("Socket/Notification error in manualAssign:", e.message);
    }

    res.status(200).json({
      message: `Booking manually assigned to ${staff.name}.`,
      bookingId: req.params.id,
      assignedTo: { id: staff._id, name: staff.name, specialization: staff.specialization },
    });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /bookings/:id/assignment-status — see full assignment attempt history
const getAssignmentStatus = async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .select("jobStatus assignedStaffId assignmentAttempts")
      .populate("assignmentAttempts.staffId", "name email specialization");
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    res.status(200).json({ booking });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /bookings/:id/review — Customer submits rating & comment for a completed booking
const createReview = async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const bookingId = req.params.id;
    const userId = req.user.userId;

    const booking = await Booking.findById(bookingId);
    if (!booking) return res.status(404).json({ message: "Booking not found." });

    if (booking.userId.toString() !== userId.toString()) {
      return res.status(403).json({ message: "You can only review your own bookings." });
    }

    if (booking.jobStatus !== "completed") {
      return res.status(400).json({ message: "You can only review completed service jobs." });
    }

    // Check if review already exists
    const existing = await Review.findOne({ bookingId });
    if (existing) {
      return res.status(400).json({ message: "You have already reviewed this booking." });
    }

    const review = await Review.create({
      bookingId,
      serviceId: booking.serviceId,
      userId,
      rating,
      comment,
    });

    // Recalculate average rating & review count for the service in MongoDB
    const allReviews = await Review.find({ serviceId: booking.serviceId });
    const totalRating = allReviews.reduce((sum, r) => sum + r.rating, 0);
    const avgRating = Math.round((totalRating / allReviews.length) * 10) / 10;

    await Service.findByIdAndUpdate(booking.serviceId, {
      rating: avgRating,
      reviewCount: allReviews.length,
    });

    res.status(201).json({ message: "Review submitted. Thank you for your feedback!", review });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /services/:id/reviews — Fetch reviews for a service
const getServiceReviews = async (req, res) => {
  try {
    const reviews = await Review.find({ serviceId: req.params.id })
      .populate("userId", "name")
      .sort({ createdAt: -1 });

    res.status(200).json({ reviews });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /bookings/sla-expired — List all bookings where 4-hour staff acceptance SLA expired
const getSLAExpiredBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ slaExpired: true })
      .populate("serviceId", "name basePrice category")
      .populate("slotId", "date time")
      .populate("userId", "name email phone")
      .populate("assignedStaffId", "name email phone")
      .sort({ slaExpiredAt: -1 });

    res.status(200).json({ bookings });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /admin/clients — Admin only list of all customer accounts with stats
const getClientsAdmin = async (req, res) => {
  try {
    // Get all customers
    const customers = await User.find({ role: "customer" }).sort({ createdAt: -1 });

    // For each customer, calculate total bookings and total spent
    const clientsWithStats = await Promise.all(
      customers.map(async (cust) => {
        const clientBookings = await Booking.find({ userId: cust._id }).sort({ createdAt: -1 });
        const totalBookings = clientBookings.length;
        
        const completedOrPaid = clientBookings.filter(
          (b) => b.paymentStatus === "paid" || b.jobStatus === "completed"
        );
        const totalSpent = completedOrPaid.reduce((sum, b) => sum + (b.customerPaidAmount || 0), 0);
        const lastBooking = clientBookings.length > 0 ? clientBookings[0].createdAt : null;

        return {
          _id: cust._id,
          name: cust.name,
          email: cust.email,
          phone: cust.phone,
          active: cust.active,
          createdAt: cust.createdAt,
          totalBookings,
          totalSpent,
          lastBooking,
        };
      })
    );

    res.status(200).json({ clients: clientsWithStats });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /admin/clients/:id/bookings — Admin only get bookings history of a client
const getClientBookingsAdmin = async (req, res) => {
  try {
    const bookings = await Booking.find({ userId: req.params.id })
      .populate("serviceId", "name category basePrice")
      .populate("slotId", "date time")
      .populate("assignedStaffId", "name email phone")
      .sort({ createdAt: -1 });
    res.status(200).json({ bookings });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  createBooking,
  getBookings,
  getUnassignedBookings,
  getSLAExpiredBookings,
  getBookingById,
  updateJobStatus,
  updatePaymentStatus,
  staffRespond,
  manualAssign,
  getAssignmentStatus,
  createReview,
  getServiceReviews,
  getClientsAdmin,
  getClientBookingsAdmin,
};
