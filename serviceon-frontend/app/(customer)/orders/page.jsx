"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { io } from "socket.io-client/dist/socket.io.js";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  Sparkles,
  RefreshCw,
  Star,
  Send,
  X,
  UserCheck,
} from "lucide-react";

const STEPPER_STAGES = [
  { id: "unassigned", label: "Booked" },
  { id: "assigned", label: "Assigned" },
  { id: "accepted", label: "Accepted" },
  { id: "on-the-way", label: "On The Way" },
  { id: "in-progress", label: "In Progress" },
  { id: "completed", label: "Completed" },
];

export default function CustomerOrdersPage() {
  const router = useRouter();
  const [bookings, setBookings] = useState([]);
  const [customerTickets, setCustomerTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  // New Support Ticket Modal
  const [supportModalBooking, setSupportModalBooking] = useState(null);
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketMessage, setTicketMessage] = useState("");
  const [ticketSending, setTicketSending] = useState(false);

  // Active Live Chat Modal for Customer
  const [activeTicket, setActiveTicket] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [replyText, setReplyText] = useState("");

  // Review & Rating Modal
  const [reviewModalBooking, setReviewModalBooking] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [commentText, setCommentText] = useState("");
  const [reviewSending, setReviewSending] = useState(false);

  useEffect(() => {
    fetchCustomerOrders();

    const socket = io("http://localhost:5001", {
      withCredentials: true,
      transports: ["websocket"],
    });

    if (activeTicket) {
      socket.emit("join:ticket", { ticketId: activeTicket._id });
    }

    socket.on("ticket:message", (msg) => {
      if (activeTicket && msg.ticketId === activeTicket._id) {
        setChatMessages((prev) => {
          const exists = prev.some((m) => m._id === msg.messageId || m._id === msg._id);
          if (exists) return prev;
          return [...prev, msg];
        });
      }
    });

    return () => {
      if (activeTicket) {
        socket.emit("leave:ticket", { ticketId: activeTicket._id });
      }
      socket.disconnect();
    };
  }, [activeTicket]);

  const fetchCustomerOrders = async () => {
    try {
      setLoading(true);
      const meRes = await axios.get("http://localhost:5001/auth/me", { withCredentials: true });
      const me = meRes.data.user;

      if (me && me.role !== "customer") {
        router.push("/team");
        return;
      }

      const res = await axios.get("http://localhost:5001/bookings", {
        withCredentials: true,
      });
      setBookings(res.data.bookings || []);

      // Fetch customer tickets
      const ticketRes = await axios.get("http://localhost:5001/tickets", { withCredentials: true });
      setCustomerTickets(ticketRes.data.tickets || []);
    } catch (err) {
      console.error("Orders fetch error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSupportChatForBooking = async (booking) => {
    // Check if customer already has a ticket for this booking
    const existingTicket = customerTickets.find(
      (t) => t.bookingId === booking._id || t.bookingId?._id === booking._id
    );

    if (existingTicket) {
      setActiveTicket(existingTicket);
      try {
        const res = await axios.get(`http://localhost:5001/tickets/${existingTicket._id}/messages`, {
          withCredentials: true,
        });
        setChatMessages(res.data.messages || []);
      } catch (err) {
        console.error("Fetch chat messages error:", err.message);
      }
    } else {
      // Open new ticket modal
      setSupportModalBooking(booking);
      setTicketSubject(`Support Request for ${booking.serviceId?.name}`);
      setTicketMessage("");
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!ticketSubject.trim()) return;

    setTicketSending(true);
    try {
      const res = await axios.post(
        "http://localhost:5001/tickets",
        {
          bookingId: supportModalBooking._id,
          subject: ticketSubject,
          category: "booking_issue",
          initialMessage: ticketMessage,
        },
        { withCredentials: true }
      );
      alert("Support ticket created! Live support agent assigned.");
      setSupportModalBooking(null);
      fetchCustomerOrders();
      // Auto open chat
      if (res.data.ticket) {
        setActiveTicket(res.data.ticket);
        setChatMessages([
          {
            _id: "init-1",
            senderRole: "customer",
            content: ticketMessage || ticketSubject,
            createdAt: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to submit support ticket.");
    } finally {
      setTicketSending(false);
    }
  };

  const handleSendCustomerReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !activeTicket) return;

    try {
      const res = await axios.post(
        `http://localhost:5001/tickets/${activeTicket._id}/messages`,
        { content: replyText },
        { withCredentials: true }
      );
      setChatMessages((prev) => [...prev, res.data.messageRecord]);
      setReplyText("");
    } catch (err) {
      alert("Failed to send message.");
    }
  };

  const handleCreateReview = async (e) => {
    e.preventDefault();
    setReviewSending(true);

    try {
      await axios.post(
        `http://localhost:5001/bookings/${reviewModalBooking._id}/review`,
        { rating: ratingValue, comment: commentText },
        { withCredentials: true }
      );
      alert("Thank you for your rating! Your review is now live on the catalog.");
      setReviewModalBooking(null);
      fetchCustomerOrders();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to submit review.");
    } finally {
      setReviewSending(false);
    }
  };

  const getStepIndex = (status) => {
    const idx = STEPPER_STAGES.findIndex((s) => s.id === status);
    return idx === -1 ? 0 : idx;
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 font-sans">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <Badge variant="info">Customer Portal</Badge>
            <h1 className="text-3xl font-black text-slate-900 mt-1">My Service Orders</h1>
            <p className="text-xs text-slate-500 mt-1">Track live progress, chat with assigned support agents, and rate completed services</p>
          </div>

          <Button size="sm" variant="secondary" onClick={fetchCustomerOrders}>
            <RefreshCw className="w-4 h-4" /> Refresh Status
          </Button>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <RefreshCw className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : bookings.length === 0 ? (
          <Card className="text-center py-16 bg-white border-slate-200">
            <Sparkles className="w-12 h-12 text-brand-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-slate-900">No Orders Found</h3>
            <p className="text-xs text-slate-500 mt-1 mb-6">You haven&apos;t booked any home services yet.</p>
            <a href="/#services">
              <Button variant="primary">Browse Services Catalog</Button>
            </a>
          </Card>
        ) : (
          <div className="space-y-6">
            {bookings.map((booking) => {
              const currentStep = getStepIndex(booking.jobStatus);
              const hasExistingTicket = customerTickets.some(
                (t) => t.bookingId === booking._id || t.bookingId?._id === booking._id
              );

              return (
                <Card key={booking._id} className="bg-white border-slate-200 p-6 space-y-6">
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 pb-4 border-b border-slate-100">
                    <div>
                      <span className="text-[11px] font-mono text-slate-400 uppercase">ID: {booking._id}</span>
                      <h3 className="text-lg font-bold text-slate-900">{booking.serviceId?.name || "Home Service"}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{booking.address?.text}</p>
                    </div>

                    <div className="text-right">
                      <span className="text-xl font-black text-brand-600">₹{booking.customerPaidAmount}</span>
                      <span className="block text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded mt-1">
                        Payment: {booking.paymentStatus.toUpperCase()} ({booking.paymentMode.toUpperCase()})
                      </span>
                    </div>
                  </div>

                  {/* 📍 Live Job Status Progress Stepper */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-700 uppercase mb-3">Live Job Progress:</h4>
                    <div className="grid grid-cols-6 gap-2 text-center">
                      {STEPPER_STAGES.map((step, idx) => {
                        const isDone = idx <= currentStep;
                        const isCurrent = idx === currentStep;

                        return (
                          <div key={step.id} className="flex flex-col items-center">
                            <div
                              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                                isCurrent
                                  ? "bg-brand-600 text-white ring-4 ring-brand-100 scale-110"
                                  : isDone
                                  ? "bg-emerald-500 text-white"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              {isDone ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                            </div>
                            <span
                              className={`text-[10px] font-bold mt-2 leading-tight ${
                                isCurrent ? "text-brand-600" : isDone ? "text-slate-800" : "text-slate-400"
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap justify-between items-center gap-3">
                    <span className="text-xs text-slate-500 font-medium">
                      Date: {booking.slotId?.date ? new Date(booking.slotId.date).toLocaleDateString() : "Scheduled Today"}
                    </span>

                    <div className="flex items-center gap-3">
                      {booking.jobStatus === "completed" && (
                        <Button
                          size="sm"
                          variant="emerald"
                          onClick={() => setReviewModalBooking(booking)}
                        >
                          <Star className="w-4 h-4 fill-white" /> Rate & Review Service
                        </Button>
                      )}

                      <Button
                        size="sm"
                        variant={hasExistingTicket ? "emerald" : "outline"}
                        onClick={() => handleOpenSupportChatForBooking(booking)}
                      >
                        <MessageSquare className="w-4 h-4" />
                        {hasExistingTicket ? "💬 Live Support Chat (Active)" : "Need Help? Raise Ticket"}
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </main>

      {/* 💬 CUSTOMER LIVE SUPPORT CHAT MODAL */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-slate-200 flex flex-col h-[550px]">
            <div className="pb-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h4 className="font-bold text-slate-900 text-base">{activeTicket.subject}</h4>
                <p className="text-xs text-slate-500">
                  Assigned Agent: <span className="font-bold text-brand-600">{activeTicket.assignedAgentId?.name || "Support Executive"}</span>
                </p>
              </div>
              <button
                onClick={() => setActiveTicket(null)}
                className="p-2 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {chatMessages.map((msg, index) => {
                const isCustomerMsg = msg.senderRole === "customer";
                return (
                  <div key={msg._id || index} className={`flex flex-col ${isCustomerMsg ? "items-end" : "items-start"}`}>
                    <div className={`p-3 rounded-2xl text-xs max-w-xs ${isCustomerMsg ? "bg-brand-600 text-white" : "bg-slate-100 text-slate-800"}`}>
                      {msg.content}
                    </div>
                    <span className="text-[9px] text-slate-400 mt-1">{new Date(msg.createdAt).toLocaleTimeString()}</span>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleSendCustomerReply} className="pt-3 border-t border-slate-100 flex gap-2">
              <input
                type="text"
                value={replyText}
                onChange={(e) => setReplyText(e.target.value)}
                placeholder="Type your message to support..."
                className="flex-1 px-4 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-900 text-xs focus:outline-none focus:border-brand-500"
              />
              <Button type="submit" variant="primary">
                <Send className="w-4 h-4" /> Send
              </Button>
            </form>
          </div>
        </div>
      )}

      {/* Support Ticket Creation Modal */}
      {supportModalBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
            <form onSubmit={handleCreateTicket} className="space-y-4">
              <h4 className="text-xl font-bold text-slate-900">Raise Support Concern</h4>
              <p className="text-xs text-slate-500">Booking: {supportModalBooking.serviceId?.name}</p>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Issue Subject</label>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="e.g. Staff delayed / Quality issue"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Details</label>
                <textarea
                  rows={3}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Provide details about your concern..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-1/2"
                  onClick={() => setSupportModalBooking(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={ticketSending} variant="primary" className="w-1/2">
                  {ticketSending ? "Submitting..." : "Submit Ticket"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewModalBooking && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-slate-100 space-y-4">
            <h4 className="text-xl font-bold text-slate-900">Rate Your Service Experience</h4>
            <p className="text-xs text-slate-500">Service: {reviewModalBooking.serviceId?.name}</p>

            <form onSubmit={handleCreateReview} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-2">Select Rating (1 to 5 Stars)</label>
                <div className="flex gap-2 justify-center py-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingValue(star)}
                      className={`text-2xl transition-transform ${
                        star <= ratingValue ? "text-amber-400 scale-110" : "text-slate-200"
                      }`}
                    >
                      ★
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Comment / Feedback</label>
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Share details about the service quality..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  className="w-1/2"
                  onClick={() => setReviewModalBooking(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={reviewSending} variant="emerald" className="w-1/2">
                  {reviewSending ? "Submitting..." : "Submit Review"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
