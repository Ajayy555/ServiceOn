const express = require("express");
const { protect, requireRole } = require("../../../middleware/auth");
const {
  createTicket,
  getTickets,
  getTicketById,
  getTicketMessages,
  sendMessage,
  updateTicketStatus,
} = require("../controllers/supportController");

const router = express.Router();

router.post("/tickets", protect, createTicket);
router.get("/tickets", protect, getTickets);
router.get("/tickets/:id", protect, getTicketById);
router.get("/tickets/:id/messages", protect, getTicketMessages);
router.post("/tickets/:id/messages", protect, sendMessage);
router.patch("/tickets/:id/status", protect, requireRole("support", "admin", "ops"), updateTicketStatus);

module.exports = router;
