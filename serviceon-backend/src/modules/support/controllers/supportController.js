const Ticket = require("../models/Ticket");
const Message = require("../models/Message");
const User = require("../../auth/models/User");
const { getIO } = require("../../../config/socket");

// POST /tickets — create a support ticket
const createTicket = async (req, res) => {
  try {
    const { subject, category, bookingId, initialMessage } = req.body;
    const userId = req.user.userId;

    // Find least-loaded support agent
    const supportAgents = await User.find({ role: "support", active: true });
    let assignedAgentId = null;

    if (supportAgents.length > 0) {
      // Calculate active open ticket count for each support agent
      const agentLoads = await Promise.all(
        supportAgents.map(async (agent) => {
          const count = await Ticket.countDocuments({
            assignedAgentId: agent._id,
            status: { $ne: "resolved" },
          });
          return { agentId: agent._id, count };
        })
      );

      // Sort by fewest active open tickets
      agentLoads.sort((a, b) => a.count - b.count);
      assignedAgentId = agentLoads[0].agentId;
    }

    const ticket = await Ticket.create({
      userId,
      subject,
      category: category || "general",
      bookingId: bookingId || null,
      assignedAgentId,
      status: "open",
    });

    // If an initial message was provided, store it
    if (initialMessage) {
      await Message.create({
        ticketId: ticket._id,
        senderId: userId,
        senderRole: req.user.role,
        content: initialMessage,
      });
    }

    // Real-time Socket Event to support/admin team + Persistent notifications
    try {
      getIO().to("admin").emit("ticket:created", {
        ticketId: ticket._id,
        subject: ticket.subject,
        category: ticket.category,
        user: userId,
      });

      const adminsAndOps = await User.find({ role: { $in: ["admin", "ops", "support"] } });
      const { createNotification } = require("../../notification/controllers/notificationController");
      const customer = await User.findById(userId);
      const customerName = customer ? customer.name : "A customer";
      for (const recipient of adminsAndOps) {
        await createNotification({
          userId: recipient._id,
          title: "🎫 New Support Ticket Raised",
          message: `Customer ${customerName} raised a ticket: "${ticket.subject}" in category: ${ticket.category}.`,
          type: "ticket_created",
          data: { ticketId: ticket._id },
        });
      }
    } catch (e) {
      console.error("Socket/Notification error in createTicket:", e.message);
    }

    res.status(201).json({ message: "Support ticket created.", ticket });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /tickets — list tickets (customer gets own, support/admin get all)
const getTickets = async (req, res) => {
  try {
    const { role, userId } = req.user;
    let filter = {};

    if (role === "customer") {
      filter.userId = userId;
    } else if (role === "support") {
      filter.$or = [{ assignedAgentId: userId }, { assignedAgentId: null }];
    }
    // admin and ops get filter = {} (all tickets across platform)

    const tickets = await Ticket.find(filter)
      .populate("userId", "name email")
      .populate("assignedAgentId", "name email")
      .sort({ updatedAt: -1 });

    res.status(200).json({ tickets });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /tickets/:id — get ticket details + chat message history
const getTicketById = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id)
      .populate("userId", "name email")
      .populate("assignedAgentId", "name email");

    if (!ticket) return res.status(404).json({ message: "Ticket not found." });

    // Authorization check
    if (
      req.user.role === "customer" &&
      ticket.userId._id.toString() !== req.user.userId.toString()
    ) {
      return res.status(403).json({ message: "Access denied." });
    }

    const messages = await Message.find({ ticketId: req.params.id })
      .populate("senderId", "name role")
      .sort({ createdAt: 1 });

    res.status(200).json({ ticket, messages });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// POST /tickets/:id/messages — send a live chat message
const sendMessage = async (req, res) => {
  try {
    const { content } = req.body;
    const ticketId = req.params.id;
    const { userId, role } = req.user;

    if (!content || !content.trim()) {
      return res.status(400).json({ message: "Message content cannot be empty." });
    }

    const ticket = await Ticket.findById(ticketId);
    if (!ticket) return res.status(404).json({ message: "Ticket not found." });

    const message = await Message.create({
      ticketId,
      senderId: userId,
      senderRole: role,
      content,
    });

    // Update ticket's lastMessageAt
    ticket.lastMessageAt = new Date();
    if (role === "support" || role === "admin") {
      ticket.assignedAgentId = userId;
      if (ticket.status === "open") ticket.status = "in_progress";
    }
    await ticket.save();

    // Emit live chat message event to room `ticket:<ticketId>`
    // Frontend listens for "ticket:message" event (both customer & admin)
    try {
      getIO().to(`ticket:${ticketId}`).emit("ticket:message", {
        messageId: message._id,
        ticketId,
        senderId: userId,
        senderRole: role,
        senderName: (await require("../../auth/models/User").findById(userId).select("name")).name,
        content: message.content,
        createdAt: message.createdAt,
      });
    } catch (e) {}

    res.status(201).json({ message: "Message sent.", messageRecord: message });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// PATCH /tickets/:id/status — update ticket status
const updateTicketStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ["open", "in_progress", "resolved", "closed"];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: `Invalid status. Allowed: ${validStatuses.join(", ")}` });
    }

    const ticket = await Ticket.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );

    if (!ticket) return res.status(404).json({ message: "Ticket not found." });

    // Emit status change event
    try {
      getIO().to(`ticket:${ticket._id}`).emit("ticket:status_changed", {
        ticketId: ticket._id,
        status: ticket.status,
      });
    } catch (e) {}

    res.status(200).json({ message: "Ticket status updated.", ticket });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

// GET /tickets/:id/messages — get message history for a ticket (used by frontend)
const getTicketMessages = async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: "Ticket not found." });

    // Authorization check
    if (
      req.user.role === "customer" &&
      ticket.userId.toString() !== req.user.userId.toString()
    ) {
      return res.status(403).json({ message: "Access denied." });
    }

    const messages = await Message.find({ ticketId: req.params.id })
      .populate("senderId", "name role")
      .sort({ createdAt: 1 });

    res.status(200).json({ messages });
  } catch (error) {
    res.status(500).json({ message: "Server error.", error: error.message });
  }
};

module.exports = {
  createTicket,
  getTickets,
  getTicketById,
  getTicketMessages,
  sendMessage,
  updateTicketStatus,
};
