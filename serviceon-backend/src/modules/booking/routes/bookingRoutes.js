const express = require("express");
const { protect, requireRole } = require("../../../middleware/auth");
const {
  getServices, getServiceById, createService, updateService, deleteService,
} = require("../controllers/serviceController");
const {
  getCategories, getAllCategoriesAdmin, createCategory, updateCategory, deleteCategory,
} = require("../controllers/categoryController");
const { getSlots, lockSlot, unlockSlot, createSlot, createBulkSlots, getSlotConfigs, upsertSlotConfig, deleteSlotConfig, generateFromConfig } = require("../controllers/slotController");
const {
  createBooking, getBookings, getUnassignedBookings, getSLAExpiredBookings, getBookingById, updateJobStatus, updatePaymentStatus,
  staffRespond, manualAssign, getAssignmentStatus, createReview, getServiceReviews,
  getClientsAdmin, getClientBookingsAdmin,
} = require("../controllers/bookingController");

const router = express.Router();

// ── Category routes ────────────────────────────────────────────────────────────
router.get("/categories",            getCategories);                                              // public
router.get("/categories/all",        protect, requireRole("admin", "ops"), getAllCategoriesAdmin);  // admin/ops
router.post("/categories",           protect, requireRole("admin"), createCategory);               // admin create
router.patch("/categories/:id",      protect, requireRole("admin"), updateCategory);               // admin update discount/image/name
router.delete("/categories/:id",     protect, requireRole("admin"), deleteCategory);               // admin deactivate

// ── Service routes ─────────────────────────────────────────────────────────────
router.get("/services",         getServices);                                    // public
router.get("/services/:id",     getServiceById);                                 // public
router.get("/services/:id/reviews", getServiceReviews);                           // public reviews
router.post("/services",        protect, requireRole("admin"), createService);   // admin only
router.patch("/services/:id",   protect, requireRole("admin"), updateService);   // admin only
router.delete("/services/:id",  protect, requireRole("admin"), deleteService);   // admin only

// ── Slot routes ────────────────────────────────────────────────────────────────
router.get("/slots",                       getSlots);                                                   // public time slot lookup
router.post("/slots",                      protect, requireRole("admin", "ops"), createSlot);           // admin/ops
router.post("/slots/bulk",                 protect, requireRole("admin", "ops"), createBulkSlots);      // admin/ops — bulk generate
router.post("/slots/:id/lock",             protect, lockSlot);                                          // customer locks slot
router.delete("/slots/:id/lock",           protect, unlockSlot);                                        // customer releases lock

// ── Slot Config routes (weekly schedule management) ────────────────────────────
router.get("/slots/config",                protect, requireRole("admin", "ops"), getSlotConfigs);       // get all configs
router.post("/slots/config",               protect, requireRole("admin", "ops"), upsertSlotConfig);     // create/update config
router.delete("/slots/config/:id",         protect, requireRole("admin", "ops"), deleteSlotConfig);     // remove config
router.post("/slots/generate-from-config", protect, requireRole("admin", "ops"), generateFromConfig);  // generate slots from config

// ── Booking routes ─────────────────────────────────────────────────────────────
router.post("/bookings",                    protect, createBooking);                                       // customer creates booking
router.get("/bookings",                     protect, getBookings);                                         // role-filtered list
router.get("/bookings/unassigned",          protect, requireRole("admin", "ops"), getUnassignedBookings);  // admin attention queue
router.get("/bookings/sla-expired",         protect, requireRole("admin", "ops"), getSLAExpiredBookings); // 4-hour SLA expired queue
router.get("/bookings/:id",                 protect, getBookingById);                                      // single booking
router.patch("/bookings/:id/status",         protect, requireRole("staff", "admin", "ops"), updateJobStatus);
router.patch("/bookings/:id/payment-status", protect, requireRole("admin"), updatePaymentStatus);

// ── Phase 4: Assignment routes ─────────────────────────────────────────────────
router.post("/bookings/:id/respond",         protect, requireRole("staff"), staffRespond);           // staff accept/reject
router.post("/bookings/:id/assign",          protect, requireRole("admin", "ops"), manualAssign);    // admin manual assign
router.get("/bookings/:id/assignment-status",protect, requireRole("admin", "ops"), getAssignmentStatus); // audit trail
router.post("/bookings/:id/review",           protect, createReview);                                 // customer rate & review completed job

// ── Admin Client management routes ─────────────────────────────────────────────
router.get("/admin/clients",                  protect, requireRole("admin"), getClientsAdmin);
router.get("/admin/clients/:id/bookings",     protect, requireRole("admin"), getClientBookingsAdmin);

module.exports = router;
