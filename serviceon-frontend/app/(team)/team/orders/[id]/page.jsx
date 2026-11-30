"use client";

import { API_BASE_URL } from "@/lib/api";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "axios";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Logo } from "@/components/ui/Logo";
import {
  ArrowLeft, Calendar, Clock, MapPin, DollarSign, User, Shield, CheckCircle2,
  AlertCircle, MessageSquare, Phone, Mail, Award, Edit, UserCheck, RefreshCw,
  Send, Trash2, KeyRound
} from "lucide-react";

const API = API_BASE_URL;

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bookingId = params.id;

  const [booking, setBooking] = useState(null);
  const [payment, setPayment] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Reassignment state
  const [reassigning, setReassigning] = useState(false);
  const [selectedStaffId, setSelectedStaffId] = useState("");

  useEffect(() => {
    if (bookingId) {
      fetchOrderDetails();
      fetchTeamMembers();
    }
  }, [bookingId]);

  const fetchOrderDetails = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API}/bookings/${bookingId}`, { withCredentials: true });
      const bookingData = res.data.booking;
      setBooking(bookingData);

      // Fetch payment record
      try {
        const payRes = await axios.get(`${API}/payments/booking/${bookingId}`, { withCredentials: true });
        setPayment(payRes.data.payment);
      } catch (e) {
        // May fail if cash on delivery booking with no payment record generated yet
      }

      // Fetch tickets linked to this booking
      try {
        const tickRes = await axios.get(`${API}/tickets`, { withCredentials: true });
        const filteredTickets = tickRes.data.tickets.filter((t) => t.bookingId?._id === bookingId || t.bookingId === bookingId);
        setTickets(filteredTickets);
      } catch (e) {}

    } catch (err) {
      console.error("Order details fetch error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchTeamMembers = async () => {
    try {
      const res = await axios.get(`${API}/auth/team`, { withCredentials: true });
      setTeamMembers(res.data.teamMembers || []);
    } catch (e) {}
  };

  const handleManualAssign = async (e) => {
    e.preventDefault();
    if (!selectedStaffId) return;
    try {
      await axios.post(`${API}/bookings/${bookingId}/assign`, { staffId: selectedStaffId }, { withCredentials: true });
      alert("Staff assigned successfully!");
      setReassigning(false);
      fetchOrderDetails();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to assign staff.");
    }
  };

  const updateStatus = async (status) => {
    try {
      await axios.patch(`${API}/bookings/${bookingId}/status`, { jobStatus: status }, { withCredentials: true });
      alert(`Job status updated to ${status}!`);
      fetchOrderDetails();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update status.");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-white gap-3">
        <RefreshCw className="w-6 h-6 animate-spin text-brand-500" />
        <span className="text-xs text-slate-400">Loading Order Records...</span>
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white space-y-4">
        <h2 className="text-xl font-bold">Booking Not Found</h2>
        <Button onClick={() => router.push("/team")}>Back to Portal</Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 space-y-6">
      <header className="flex justify-between items-center pb-4 border-b border-slate-800">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push("/team")}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-2xl font-black text-white">Order Details</h1>
            <p className="text-xs text-slate-400">ID: {booking._id}</p>
          </div>
        </div>
        <Logo light={true} subtext="Enterprise Portal" />
      </header>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column: Order Summary + Service Info */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <div className="flex justify-between items-start">
              <div>
                <Badge variant={booking.jobStatus === "completed" ? "success" : booking.jobStatus === "unassigned" ? "warning" : "info"}>
                  {booking.jobStatus.toUpperCase()}
                </Badge>
                <h2 className="text-xl font-black text-white mt-2">{booking.serviceId?.name}</h2>
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">{booking.serviceId?.category}</span>
              </div>
              <div className="text-right">
                <span className="block text-xs text-slate-400">Paid Amount</span>
                <span className="text-2xl font-black text-emerald-400">₹{booking.customerPaidAmount}</span>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-slate-800 text-xs">
              <div className="space-y-2">
                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Schedule Details</p>
                <div className="flex items-center gap-2 text-slate-200">
                  <Calendar className="w-4 h-4 text-brand-400" />
                  <span>{booking.slotId?.date ? new Date(booking.slotId.date).toLocaleDateString("en-US", { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : "N/A"}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-200">
                  <Clock className="w-4 h-4 text-brand-400" />
                  <span>{booking.slotId?.time || "N/A"}</span>
                </div>
              </div>
              <div className="space-y-2">
                <p className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Customer Address</p>
                <div className="flex items-start gap-2 text-slate-200">
                  <MapPin className="w-4 h-4 text-brand-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{booking.address?.text}</span>
                </div>
              </div>
            </div>
          </Card>

          {/* Payment Detail Section */}
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Payment Audit Trail</h3>
            
            <div className="grid sm:grid-cols-2 gap-4 text-xs">
              <div className="space-y-1.5 p-4 rounded-xl bg-slate-800/40">
                <span className="text-slate-400">Payment Status</span>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`w-2.5 h-2.5 rounded-full ${booking.paymentStatus === "paid" ? "bg-emerald-500" : "bg-amber-500 animate-pulse"}`} />
                  <span className="font-extrabold text-white uppercase">{booking.paymentStatus}</span>
                </div>
              </div>
              <div className="space-y-1.5 p-4 rounded-xl bg-slate-800/40">
                <span className="text-slate-400">Payment Mode</span>
                <span className="block font-extrabold text-white mt-1 uppercase">{booking.paymentMode}</span>
              </div>
            </div>

            {payment && (
              <div className="p-4 rounded-xl bg-slate-800/20 border border-slate-800 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-400">Stripe Session ID</span>
                  <span className="font-mono text-slate-300">{payment.stripeSessionId || "N/A"}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Base Price</span>
                  <span className="text-slate-300">₹{booking.serviceId?.basePrice}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Discount Percentage</span>
                  <span className="text-slate-300">{booking.discountApplied}%</span>
                </div>
                <div className="flex justify-between font-bold border-t border-slate-800 pt-2 text-white">
                  <span>Final Transaction Amount</span>
                  <span className="text-emerald-400">₹{payment.amount}</span>
                </div>
              </div>
            )}
          </Card>

          {/* Connected Support Tickets */}
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Customer Support tickets ({tickets.length})</h3>
            {tickets.length === 0 ? (
              <p className="text-xs text-slate-500">No active complaints or tickets for this booking.</p>
            ) : (
              <div className="space-y-2.5">
                {tickets.map((t) => (
                  <div key={t._id} className="p-3 rounded-xl bg-slate-800/40 border border-slate-800 flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-white">{t.subject}</p>
                      <span className="text-slate-400 text-[10px]">Category: {t.category} • Status: {t.status}</span>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => router.push(`/team?tab=support`)}>
                      Open Chat
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Column: Staff Assignment & Admin Controls */}
        <div className="space-y-6">
          {/* Staff Info Card */}
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Assigned Professional</h3>
            
            {booking.assignedStaffId ? (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center font-black text-white text-base">
                    {booking.assignedStaffId.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h4 className="font-bold text-white">{booking.assignedStaffId.name}</h4>
                    <span className="text-[10px] bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold">
                      {(booking.assignedStaffId.specialization || []).join(", ") || "General Partner"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-855 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-400 flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> Phone</span>
                    <span className="text-slate-200">{booking.assignedStaffId.phone || "N/A"}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400 flex items-center gap-1"><Mail className="w-3.5 h-3.5" /> Email</span>
                    <span className="text-slate-200">{booking.assignedStaffId.email || "N/A"}</span>
                  </div>
                  <div className="flex justify-between pt-1 font-bold text-white border-t border-slate-855/50 mt-1">
                    <span>Staff payout amount</span>
                    <span className="text-indigo-400">₹{booking.staffPayoutAmount}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-4 space-y-3">
                <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
                <p className="text-xs text-slate-400">No partner assigned currently.</p>
              </div>
            )}

            {booking.jobStatus !== "completed" && (
              <div className="pt-3 border-t border-slate-855">
                {!reassigning ? (
                  <Button size="sm" variant="primary" className="w-full font-bold" onClick={() => setReassigning(true)}>
                    <UserCheck className="w-3.5 h-3.5" /> Manual Reassign Staff
                  </Button>
                ) : (
                  <form onSubmit={handleManualAssign} className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Select Professional</label>
                      <select
                        value={selectedStaffId}
                        onChange={(e) => setSelectedStaffId(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg bg-slate-850 border border-slate-700 text-white text-xs"
                        required
                      >
                        <option value="">— Select Staff —</option>
                        {teamMembers.filter((m) => m.role === "staff" && m.active).map((m) => (
                          <option key={m._id} value={m._id}>
                            {m.name} ({(m.specialization || []).join(", ")}) {m.isAvailable ? "— Available" : "— Busy"}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <Button size="xs" variant="secondary" className="w-1/2" type="button" onClick={() => setReassigning(false)}>
                        Cancel
                      </Button>
                      <Button size="xs" variant="emerald" className="w-1/2" type="submit">
                        Confirm
                      </Button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </Card>

          {/* Admin Controls */}
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-300">Admin Actions</h3>
            <div className="space-y-2 text-xs">
              <span className="text-slate-400 block mb-1">Override Job Status:</span>
              <div className="grid grid-cols-2 gap-2">
                <Button size="xs" variant="secondary" className="w-full text-slate-300" onClick={() => updateStatus("on-the-way")}>
                  On the Way
                </Button>
                <Button size="xs" variant="secondary" className="w-full text-slate-300" onClick={() => updateStatus("in-progress")}>
                  In Progress
                </Button>
                <Button size="xs" variant="emerald" className="w-full text-white" onClick={() => updateStatus("completed")}>
                  Complete Job
                </Button>
                <Button size="xs" variant="danger" className="w-full text-white" onClick={() => updateStatus("cancelled")}>
                  Cancel Job
                </Button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
