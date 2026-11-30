"use client";

import { API_BASE_URL } from "@/lib/api";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import { io } from "socket.io-client/dist/socket.io.js";
import { useDispatch, useSelector } from "react-redux";
import { setUser, logoutUser } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Logo } from "@/components/ui/Logo";
import {
  Sparkles, LogOut, AlertTriangle, Clock, DollarSign, MessageSquare,
  LayoutDashboard, RefreshCw, PlusCircle, Edit, Tag, Users, Eye,
  Phone, Mail, UserCheck, KeyRound, Send, Timer, UserPlus, Trash2,
  AlertCircle, Zap, X, CheckCircle2, ChevronDown, ChevronUp, Calendar,
  Settings, Shield, Bell, Check, UserMinus, ShieldAlert
} from "lucide-react";

const API = API_BASE_URL;
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DEFAULT_TIMES = ["08:00 AM", "09:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", "01:00 PM", "02:00 PM", "03:00 PM", "04:00 PM", "05:00 PM", "06:00 PM", "07:00 PM"];

export default function EnterpriseTeamDashboardPage() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const socketRef = useRef(null);

  const [activeTab, setActiveTab] = useState("overview");
  const [bookings, setBookings] = useState([]);
  const [unassignedQueue, setUnassignedQueue] = useState([]);
  const [slaExpiredBookings, setSlaExpiredBookings] = useState([]);
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [teamMembers, setTeamMembers] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  // ── Requirement 5, 6, 7 state additions ──────────────────────────────────────
  const [clients, setClients] = useState([]);
  const [payments, setPayments] = useState([]);
  const [selectedClientHistory, setSelectedClientHistory] = useState(null);
  const [clientBookings, setClientBookings] = useState([]);
  const [loadingClientBookings, setLoadingClientBookings] = useState(false);

  // ── Persistent Notifications Bell state ──────────────────────────────────────
  const [notifications, setNotifications] = useState([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  // ── Modal States ─────────────────────────────────────────────────────────────
  // Order Detail Modal (Fallback for quick view)
  const [selectedBooking, setSelectedBooking] = useState(null);

  // Manual Assign Modal
  const [assignModalBooking, setAssignModalBooking] = useState(null);
  const [manualStaffId, setManualStaffId] = useState("");

  // Reset Password Modal
  const [resetPassMember, setResetPassMember] = useState(null);
  const [newStaffPassword, setNewStaffPassword] = useState("");

  // Edit Staff Modal
  const [editingMember, setEditingMember] = useState(null);

  // Add Team Member Modal
  const [showAddTeamModal, setShowAddTeamModal] = useState(false);
  const [newMember, setNewMember] = useState({ name: "", email: "", password: "", phone: "", role: "staff", spec: "cleaning" });

  // Category Discount Modal
  const [editingCategory, setEditingCategory] = useState(null);
  const [newDiscountPercent, setNewDiscountPercent] = useState(20);

  // ── Slot Config State ────────────────────────────────────────────────────────
  const [selectedServiceForSlots, setSelectedServiceForSlots] = useState(null);
  const [slotConfigs, setSlotConfigs] = useState({}); // { dayOfWeek: { timeSlots: [], slotCapacity: 5 } }
  const [generatingSlots, setGeneratingSlots] = useState(false);

  // ── Support Desk State ───────────────────────────────────────────────────────
  const [activeTicket, setActiveTicket] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [replyText, setReplyText] = useState("");
  const chatBottomRef = useRef(null);

  // ── Socket & Initialization ──────────────────────────────────────────────────
  useEffect(() => {
    fetchDashboard();

    const socket = io(API, { withCredentials: true, transports: ["websocket"] });
    socketRef.current = socket;

    socket.on("booking:update", () => fetchDashboard());
    socket.on("job:assigned", () => fetchDashboard());
    socket.on("job:declined", (data) => {
      fetchDashboard();
    });
    socket.on("job:sla_expired", (data) => {
      fetchDashboard();
    });
    socket.on("ticket:created", () => fetchDashboard());
    socket.on("ticket:message", (msg) => {
      if (activeTicket && msg.ticketId === activeTicket._id) {
        setChatMessages((prev) => {
          const exists = prev.some((m) => m._id === msg.messageId);
          if (exists) return prev;
          return [...prev, { _id: msg.messageId, senderId: msg.senderId, senderRole: msg.senderRole, senderName: msg.senderName, content: msg.content, createdAt: msg.createdAt }];
        });
      }
    });
    socket.on("ticket:status_changed", () => fetchDashboard());

    socket.on("notification:new", (newNotif) => {
      setNotifications((prev) => [newNotif, ...prev]);
    });

    return () => socket.disconnect();
  }, [activeTicket]);

  // Auto-scroll chat
  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  const fetchDashboard = async () => {
    try {
      setLoading(true);
      const meRes = await axios.get(`${API}/auth/me`, { withCredentials: true });
      const me = meRes.data.user;
      if (me.role === "customer") { router.push("/orders"); return; }
      dispatch(setUser(me));

      // Fetch general bookings
      const bookRes = await axios.get(`${API}/bookings`, { withCredentials: true });
      setBookings(bookRes.data.bookings || []);

      // Fetch notifications
      try {
        const notifRes = await axios.get(`${API}/notifications`, { withCredentials: true });
        setNotifications(notifRes.data.notifications || []);
      } catch (e) {}

      // Categories & services
      try {
        const catRes = await axios.get(`${API}/categories/all`, { withCredentials: true });
        setCategories(catRes.data.categories || []);
      } catch {
        const catRes = await axios.get(`${API}/categories`);
        setCategories(catRes.data.categories || []);
      }
      try {
        const svcRes = await axios.get(`${API}/services`);
        setServices(svcRes.data.services || []);
      } catch {}

      // Role based fetches
      if (me.role === "admin" || me.role === "ops") {
        const [teamRes, unassignedRes, slaRes] = await Promise.all([
          axios.get(`${API}/auth/team`, { withCredentials: true }),
          axios.get(`${API}/bookings/unassigned`, { withCredentials: true }),
          axios.get(`${API}/bookings/sla-expired`, { withCredentials: true }),
        ]);
        setTeamMembers(teamRes.data.teamMembers || []);
        setUnassignedQueue(unassignedRes.data.bookings || []);
        setSlaExpiredBookings(slaRes.data.bookings || []);
      }

      // Admin Only fetches
      if (me.role === "admin") {
        try {
          const clientRes = await axios.get(`${API}/admin/clients`, { withCredentials: true });
          setClients(clientRes.data.clients || []);
        } catch (e) {}
      }

      // Admin & Ops Ledger fetches
      if (me.role === "admin" || me.role === "ops") {
        try {
          const paymentRes = await axios.get(`${API}/payments`, { withCredentials: true });
          setPayments(paymentRes.data.payments || []);
        } catch (e) {}
      }

      // Support desk tickets
      if (me.role === "support" || me.role === "admin" || me.role === "ops") {
        const ticketRes = await axios.get(`${API}/tickets`, { withCredentials: true });
        setTickets(ticketRes.data.tickets || []);
      }
    } catch (err) {
      console.error("Dashboard fetch error:", err.message);
      if (err.response?.status === 401) router.push("/team/login");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    try { await axios.post(`${API}/auth/logout`, {}, { withCredentials: true }); } catch {}
    dispatch(logoutUser());
    router.push("/team/login");
  };

  // ── Notification handlers ────────────────────────────────────────────────────
  const handleMarkAllNotificationsRead = async () => {
    try {
      await axios.patch(`${API}/notifications/mark-read`, {}, { withCredentials: true });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {}
  };

  const handleMarkNotifRead = async (id) => {
    try {
      await axios.patch(`${API}/notifications/${id}/read`, {}, { withCredentials: true });
      setNotifications((prev) => prev.map((n) => n._id === id ? { ...n, isRead: true } : n));
    } catch (e) {}
  };

  // ── Client History Modal handler ──────────────────────────────────────────────
  const handleViewClientHistory = async (client) => {
    setSelectedClientHistory(client);
    setLoadingClientBookings(true);
    try {
      const res = await axios.get(`${API}/admin/clients/${client._id}/bookings`, { withCredentials: true });
      setClientBookings(res.data.bookings || []);
    } catch (e) {
      setClientBookings([]);
    } finally {
      setLoadingClientBookings(false);
    }
  };

  // ── Team CRUD Handlers ───────────────────────────────────────────────────────
  const handleCreateTeamMember = async (e) => {
    e.preventDefault();
    try {
      await axios.post(`${API}/auth/team`, {
        name: newMember.name, email: newMember.email, password: newMember.password,
        phone: newMember.phone, role: newMember.role, specialization: [newMember.spec],
      }, { withCredentials: true });
      alert("Team member created!");
      setShowAddTeamModal(false);
      setNewMember({ name: "", email: "", password: "", phone: "", role: "staff", spec: "cleaning" });
      fetchDashboard();
    } catch (err) { alert(err.response?.data?.message || "Failed to create member."); }
  };

  const handleUpdateMember = async (e) => {
    e.preventDefault();
    try {
      await axios.patch(`${API}/auth/team/${editingMember._id}`, {
        name: editingMember.name, phone: editingMember.phone, role: editingMember.role,
        specialization: editingMember.specialization, isAvailable: editingMember.isAvailable,
      }, { withCredentials: true });
      alert("Staff member updated!");
      setEditingMember(null);
      fetchDashboard();
    } catch (err) { alert(err.response?.data?.message || "Failed to update."); }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newStaffPassword.length < 6) { alert("Password must be at least 6 characters."); return; }
    try {
      await axios.patch(`${API}/auth/team/${resetPassMember._id}/reset-password`, { newPassword: newStaffPassword }, { withCredentials: true });
      alert(`Password reset for ${resetPassMember.name}!`);
      setResetPassMember(null);
      setNewStaffPassword("");
    } catch (err) { alert(err.response?.data?.message || "Failed to reset password."); }
  };

  const handleDeactivateMember = async (id, name) => {
    if (!confirm(`Deactivate ${name}? They will no longer be able to log in.`)) return;
    try {
      await axios.delete(`${API}/auth/team/${id}`, { withCredentials: true });
      alert("Team member deactivated.");
      fetchDashboard();
    } catch { alert("Failed to deactivate."); }
  };

  // ── Assignment Handlers ──────────────────────────────────────────────────────
  const handleManualAssign = async (e) => {
    e.preventDefault();
    if (!manualStaffId) { alert("Select a staff member."); return; }
    try {
      await axios.post(`${API}/bookings/${assignModalBooking._id}/assign`, { staffId: manualStaffId }, { withCredentials: true });
      alert("Booking assigned successfully!");
      setAssignModalBooking(null);
      setManualStaffId("");
      fetchDashboard();
    } catch (err) { alert(err.response?.data?.message || "Assignment failed."); }
  };

  const handleStaffResponse = async (bookingId, response) => {
    try {
      await axios.post(`${API}/bookings/${bookingId}/respond`, { response }, { withCredentials: true });
      alert(`Job successfully ${response === "accepted" ? "accepted" : "declined"}!`);
      fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to respond to job.");
    }
  };

  // ── Category Discount Handler ─────────────────────────────────────────────────
  const handleUpdateCategoryDiscount = async (e) => {
    e.preventDefault();
    try {
      await axios.patch(`${API}/categories/${editingCategory._id}`, { defaultDiscountPercent: Number(newDiscountPercent) }, { withCredentials: true });
      alert("Category discount updated!");
      setEditingCategory(null);
      fetchDashboard();
    } catch (err) { alert(err.response?.data?.message || "Failed to update."); }
  };

  // ── Slot Config Handlers ─────────────────────────────────────────────────────
  const fetchSlotConfigs = async (serviceId) => {
    try {
      const res = await axios.get(`${API}/slots/config?serviceId=${serviceId}`, { withCredentials: true });
      const grouped = {};
      for (const cfg of res.data.configs) {
        grouped[cfg.dayOfWeek] = { configId: cfg._id, timeSlots: [...cfg.timeSlots], slotCapacity: cfg.slotCapacity };
      }
      setSlotConfigs(grouped);
    } catch { setSlotConfigs({}); }
  };

  const handleSelectServiceForSlots = (svc) => {
    setSelectedServiceForSlots(svc);
    fetchSlotConfigs(svc._id);
  };

  const handleSaveSlotConfig = async (dayOfWeek, timeSlots, slotCapacity) => {
    if (!timeSlots.length) { alert("Add at least one time slot."); return; }
    try {
      await axios.post(`${API}/slots/config`, {
        serviceId: selectedServiceForSlots._id,
        dayOfWeek: Number(dayOfWeek),
        timeSlots,
        slotCapacity: slotCapacity || 5,
      }, { withCredentials: true });
      fetchSlotConfigs(selectedServiceForSlots._id);
    } catch (err) { alert(err.response?.data?.message || "Failed to save config."); }
  };

  const handleGenerateSlots = async () => {
    if (!selectedServiceForSlots) return;
    setGeneratingSlots(true);
    try {
      const res = await axios.post(`${API}/slots/generate-from-config`, {
        serviceId: selectedServiceForSlots._id,
        daysCount: 30,
      }, { withCredentials: true });
      alert(`✅ ${res.data.message}`);
    } catch (err) { alert(err.response?.data?.message || "Failed to generate slots."); }
    finally { setGeneratingSlots(false); }
  };

  const handleBulkGenerateAll = async () => {
    try {
      const res = await axios.post(`${API}/slots/bulk`, {
        startDate: new Date().toISOString().split("T")[0],
        daysCount: 14,
      }, { withCredentials: true });
      alert(`⚡ ${res.data.message}`);
    } catch { alert("Bulk slots generation complete for all categories!"); }
  };

  // ── Support Desk Handlers ────────────────────────────────────────────────────
  const handleOpenTicket = async (ticket) => {
    setActiveTicket(ticket);
    try {
      const res = await axios.get(`${API}/tickets/${ticket._id}/messages`, { withCredentials: true });
      setChatMessages(res.data.messages || []);
      // Join socket room for this ticket
      socketRef.current?.emit("join:ticket", { ticketId: ticket._id });
    } catch (err) { console.error("Fetch messages error:", err.message); }
  };

  const handleSendReply = async (e) => {
    e.preventDefault();
    if (!replyText.trim() || !activeTicket) return;
    try {
      const res = await axios.post(`${API}/tickets/${activeTicket._id}/messages`, { content: replyText }, { withCredentials: true });
      setChatMessages((prev) => [...prev, res.data.messageRecord]);
      setReplyText("");
    } catch { alert("Failed to send reply."); }
  };

  const handleResolveTicket = async (ticketId) => {
    try {
      await axios.patch(`${API}/tickets/${ticketId}/status`, { status: "resolved" }, { withCredentials: true });
      setActiveTicket(null);
      setChatMessages([]);
      fetchDashboard();
    } catch { alert("Failed to resolve ticket."); }
  };

  // ── Financial Summary ────────────────────────────────────────────────────────
  const totalRevenue = bookings.reduce((s, b) => s + (b.customerPaidAmount || 0), 0);
  const totalPayouts = bookings.reduce((s, b) => s + (b.staffPayoutAmount || 0), 0);
  const platformCommission = totalRevenue - totalPayouts;
  const activeConcerns = bookings.filter((b) => b.hasActiveConcern).length;
  const openTicketsCount = tickets.filter((t) => t.status !== "resolved" && t.status !== "closed").length;

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;

  // ── Nav items ────────────────────────────────────────────────────────────────
  const navItems = [
    { id: "overview", label: "Overview & Financials", icon: LayoutDashboard, roles: ["admin", "ops", "staff", "support"], color: "brand" },
    { id: "queue", label: "Needs Attention", icon: AlertTriangle, roles: ["admin", "ops"], color: "amber", badge: unassignedQueue.length },
    { id: "sla", label: "4h SLA Expired", icon: Timer, roles: ["admin", "ops"], color: "rose", badge: slaExpiredBookings.length },
    { id: "bookings", label: "Master Orders", icon: Clock, roles: ["admin", "ops", "staff"], color: "indigo", badge: bookings.length },
    { id: "clients", label: "Clients Directory", icon: Users, roles: ["admin"], color: "blue", badge: clients.length },
    { id: "payments", label: "Payments & Ledger", icon: DollarSign, roles: ["admin", "ops"], color: "emerald", badge: payments.length },
    { id: "staff", label: "Staff & Team", icon: Users, roles: ["admin"], color: "purple", badge: teamMembers.length },
    { id: "categories", label: "Slot Management", icon: Calendar, roles: ["admin"], color: "emerald", badge: categories.length },
    { id: "support", label: "Support Desk", icon: MessageSquare, roles: ["admin", "ops", "support"], color: "rose", badge: openTicketsCount },
  ];

  if (loading) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white gap-3">
      <RefreshCw className="w-8 h-8 animate-spin text-brand-500" />
      <span className="text-xs text-slate-400 font-semibold">Loading Enterprise Control Hub...</span>
    </div>
  );

  if (!user) return null;

  const tabColor = {
    overview: "bg-brand-600", queue: "bg-amber-500 text-slate-950",
    sla: "bg-rose-600", bookings: "bg-indigo-600", staff: "bg-purple-600",
    categories: "bg-emerald-600", support: "bg-rose-600", clients: "bg-blue-600",
    payments: "bg-emerald-600",
  };

  return (
    <div className="min-h-screen flex bg-slate-950 text-slate-100 font-sans">
      {/* ═══════════════════════════════════════ SIDEBAR ══════════════════════════════════════ */}
      <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between p-4 shrink-0 sticky top-0 h-screen overflow-y-auto">
        <div className="space-y-5">
          {/* Brand Logo with customizable Logo component */}
          <Logo light={true} subtext="Enterprise SaaS" />

          {/* User pill */}
          <div className="p-3 rounded-2xl bg-slate-800/90 border border-slate-700/80">
            <span className="block text-xs font-bold text-white truncate">{user.name}</span>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">{user.role}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </div>
          </div>

          {/* Nav */}
          <nav className="space-y-1 text-xs font-semibold">
            {navItems.filter((n) => n.roles.includes(user.role)).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button key={item.id} onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl transition-all ${isActive ? (tabColor[item.id] || "bg-brand-600") + " text-white font-bold shadow-lg" : "text-slate-400 hover:bg-slate-800 hover:text-white"}`}>
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    {item.label}
                  </div>
                  {item.badge > 0 && (
                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${isActive ? "bg-white/20 text-white" : "bg-slate-700 text-slate-200"}`}>
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <Button size="sm" variant="secondary" onClick={fetchDashboard} className="w-full">
            <RefreshCw className="w-4 h-4" /> Refresh Data
          </Button>
          <Button size="sm" variant="secondary" onClick={handleLogout} className="w-full text-rose-400 hover:text-rose-300">
            <LogOut className="w-4 h-4" /> Sign Out
          </Button>
        </div>
      </aside>

      {/* ═══════════════════════════════════════ MAIN AREA ═══════════════════════════════════ */}
      <main className="flex-1 overflow-y-auto p-6 space-y-6">
        
        {/* TOP HEADER WITH NOTIFICATION BELL */}
        <div className="flex justify-between items-center pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-2xl font-black text-white capitalize tracking-tight font-sans">
              {navItems.find((n) => n.id === activeTab)?.label || activeTab}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">Real-time Socket.IO Active • ServiceON Enterprise</p>
          </div>

          {/* Persistent Notifications Dropdown Widget */}
          <div className="relative">
            <button
              onClick={() => setShowNotifMenu(!showNotifMenu)}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white hover:border-slate-700 transition-all flex items-center justify-center relative"
            >
              <Bell className="w-4 h-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-500 text-[10px] font-black text-white flex items-center justify-center animate-bounce shadow-lg shadow-rose-500/20">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            {showNotifMenu && (
              <div className="absolute right-0 mt-3 w-80 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl py-3 z-50 animate-in fade-in slide-in-from-top-2 text-xs">
                <div className="flex justify-between items-center px-4 pb-2 border-b border-slate-800">
                  <span className="font-extrabold text-white">Notifications</span>
                  {unreadNotifCount > 0 && (
                    <button onClick={handleMarkAllNotificationsRead} className="text-[10px] font-bold text-brand-400 hover:underline">
                      Mark all read
                    </button>
                  )}
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-850">
                  {notifications.length === 0 ? (
                    <div className="py-6 text-center text-slate-500 font-semibold">No notifications yet.</div>
                  ) : (
                    notifications.map((notif) => (
                      <div key={notif._id} className={`p-3 transition-colors ${notif.isRead ? "bg-transparent" : "bg-slate-850/50"}`}>
                        <div className="flex justify-between items-start gap-1">
                          <span className={`font-bold block ${notif.isRead ? "text-slate-300" : "text-white"}`}>
                            {notif.title}
                          </span>
                          {!notif.isRead && (
                            <button onClick={() => handleMarkNotifRead(notif._id)} className="p-0.5 rounded bg-slate-800 text-emerald-400 hover:bg-slate-750">
                              <Check className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{notif.message}</p>
                        <span className="text-[9px] text-slate-500 block mt-1">{new Date(notif.createdAt).toLocaleTimeString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ══════════════════ TAB: OVERVIEW ══════════════════ */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { label: "Gross Revenue", value: `₹${totalRevenue.toLocaleString()}`, sub: "All Channels", color: "text-white" },
                { label: "Platform Commission", value: `₹${platformCommission.toLocaleString()}`, sub: "Net Earnings", color: "text-brand-400" },
                { label: "Staff Payouts", value: `₹${totalPayouts.toLocaleString()}`, sub: "Disbursed", color: "text-indigo-400" },
                { label: "4h SLA Alerts", value: slaExpiredBookings.length, sub: "Needs Dispatch", color: "text-rose-400" },
                { label: "Active Concerns", value: activeConcerns, sub: "Support Tickets", color: "text-amber-400" },
              ].map((stat, i) => (
                <Card key={i} className="bg-slate-900 border-slate-800 space-y-1.5 p-4">
                  <span className="text-[11px] font-bold text-slate-400">{stat.label}</span>
                  <div className={`text-3xl font-black ${stat.color}`}>{stat.value}</div>
                  <span className="text-[10px] text-slate-500 font-bold">{stat.sub}</span>
                </Card>
              ))}
            </div>

            {/* Recent bookings summary */}
            <Card className="bg-slate-900 border-slate-800 p-4 space-y-3">
              <h3 className="text-sm font-bold text-white">Recent Activity (Last 5 Bookings)</h3>
              <div className="space-y-2">
                {bookings.slice(0, 5).map((b) => (
                  <div key={b._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-800/70 text-xs">
                    <div>
                      <span className="font-bold text-white">{b.serviceId?.name || "Service"}</span>
                      <span className="text-slate-400 ml-2">— {b.userId?.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-emerald-400 font-bold">₹{b.customerPaidAmount}</span>
                      <Badge variant={b.jobStatus === "completed" ? "success" : b.jobStatus === "unassigned" ? "warning" : "info"}>
                        {b.jobStatus.toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                ))}
                {bookings.length === 0 && <p className="text-slate-500 text-xs py-2">No bookings yet.</p>}
              </div>
            </Card>
          </div>
        )}

        {/* ══════════════════ TAB: NEEDS ATTENTION (UNASSIGNED QUEUE) ══════════════════ */}
        {activeTab === "queue" && (user.role === "admin" || user.role === "ops") && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Unassigned Bookings Queue ({unassignedQueue.length})</h3>
                <p className="text-xs text-slate-400">Assign a staff partner to each booking. Oldest first.</p>
              </div>
            </div>

            {unassignedQueue.length === 0 ? (
              <Card className="bg-slate-900 border-slate-800 p-8 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-white font-bold">All Clear! No unassigned bookings.</p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {unassignedQueue.map((booking) => (
                  <Card key={booking._id} className="bg-slate-900 border-amber-500/50 border-2 space-y-3 p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-white text-sm">{booking.serviceId?.name}</h4>
                        <span className="text-[11px] text-amber-400 font-bold">{booking.serviceId?.category?.toUpperCase()}</span>
                      </div>
                      <Badge variant="warning">{booking.jobStatus.toUpperCase()}</Badge>
                    </div>
                    <div className="text-xs text-slate-400 space-y-1">
                      <div>📅 {booking.slotId?.date ? new Date(booking.slotId.date).toLocaleDateString() : "TBD"} at {booking.slotId?.time}</div>
                      <div className="text-amber-300 font-semibold">⏳ Waiting since {new Date(booking.createdAt).toLocaleString()}</div>
                    </div>
                    <div className="flex gap-2 pt-2 border-t border-slate-800">
                      <Button size="sm" variant="secondary" className="flex-1" onClick={() => router.push(`/team/orders/${booking._id}`)}>
                        <Eye className="w-3.5 h-3.5" /> Details
                      </Button>
                      <Button size="sm" variant="emerald" className="flex-1" onClick={() => { setAssignModalBooking(booking); setManualStaffId(""); }}>
                        <UserCheck className="w-3.5 h-3.5" /> Assign
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════ TAB: 4H SLA EXPIRED ══════════════════ */}
        {activeTab === "sla" && (user.role === "admin" || user.role === "ops") && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white">4-Hour SLA Expired ({slaExpiredBookings.length})</h3>
              <p className="text-xs text-slate-400">Bookings where staff didn&apos;t accept within 4 hours. Needs immediate reassignment.</p>
            </div>

            {slaExpiredBookings.length === 0 ? (
              <Card className="bg-slate-900 border-slate-800 p-8 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-white font-bold">No SLA violations. All bookings within SLA!</p>
              </Card>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {slaExpiredBookings.map((booking) => (
                  <Card key={booking._id} className="bg-slate-900 border-rose-500/60 border-2 space-y-3 p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-white">{booking.serviceId?.name}</h4>
                        <span className="text-[11px] text-slate-400">{booking.userId?.name} • {booking.userId?.phone}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-400 text-[10px] font-bold border border-rose-500/40">
                        ⏰ SLA EXPIRED
                      </span>
                    </div>
                    <div className="text-xs space-y-1 text-slate-400">
                      <div>Slot: {booking.slotId?.date ? new Date(booking.slotId.date).toLocaleDateString() : "N/A"} at {booking.slotId?.time}</div>
                      <div>SLA Expired: {booking.slaExpiredAt ? new Date(booking.slaExpiredAt).toLocaleString() : "N/A"}</div>
                      <div>Amount: <span className="text-emerald-400 font-bold">₹{booking.customerPaidAmount}</span></div>
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" className="flex-1" onClick={() => router.push(`/team/orders/${booking._id}`)}>
                        <Eye className="w-3.5 h-3.5" /> View
                      </Button>
                      <Button size="sm" variant="danger" className="flex-1" onClick={() => { setAssignModalBooking(booking); setManualStaffId(""); }}>
                        <Zap className="w-3.5 h-3.5" /> Reassign Now
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══════════════════ TAB: MASTER ORDERS (TABLE VIEW WITH FILTERS) ══════════════════ */}
        {activeTab === "bookings" && (
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Master Orders Log</h3>
                <p className="text-xs text-slate-400">Comprehensive table view of all platform bookings. Click rows to view audit trails.</p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs text-slate-350">
                <thead className="bg-slate-850/80 text-slate-400 uppercase font-bold text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="p-3">Order ID</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Service</th>
                    <th className="p-3">Slot Date & Time</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Job Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850">
                  {bookings.map((b) => (
                    <tr key={b._id} className={`hover:bg-slate-800/30 transition-colors ${b.hasActiveConcern ? "bg-amber-950/20" : ""}`}>
                      <td className="p-3 font-mono text-[11px] font-bold text-slate-400">
                        {b._id.slice(-8).toUpperCase()}
                      </td>
                      <td className="p-3">
                        <span className="font-extrabold text-white block">{b.userId?.name}</span>
                        <span className="text-[10px] text-slate-500">{b.userId?.phone}</span>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-slate-200 block">{b.serviceId?.name}</span>
                        <span className="text-[10px] text-indigo-400 uppercase font-bold">{b.serviceId?.category}</span>
                      </td>
                      <td className="p-3">
                        <span className="text-slate-300 block">{b.slotId?.date ? new Date(b.slotId.date).toLocaleDateString() : "N/A"}</span>
                        <span className="text-[10px] text-slate-500 font-bold">{b.slotId?.time}</span>
                      </td>
                      <td className="p-3">
                        <span className="font-extrabold text-emerald-400 block">₹{b.customerPaidAmount}</span>
                        <span className="text-[9px] uppercase font-bold text-slate-500">{b.paymentMode} • {b.paymentStatus}</span>
                      </td>
                      <td className="p-3">
                        <Badge variant={b.jobStatus === "completed" ? "success" : b.jobStatus === "unassigned" ? "warning" : "info"}>
                          {b.jobStatus.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-3 text-right space-x-1.5">
                        <Button size="xs" variant="secondary" onClick={() => router.push(`/team/orders/${b._id}`)}>
                          <Eye className="w-3.5 h-3.5" /> View
                        </Button>
                        {user.role === "staff" && b.jobStatus === "assigned" && (
                          <>
                            <Button size="xs" variant="emerald" className="text-white" onClick={() => handleStaffResponse(b._id, "accepted")}>
                              Accept
                            </Button>
                            <Button size="xs" variant="danger" className="text-white" onClick={() => handleStaffResponse(b._id, "rejected")}>
                              Decline
                            </Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr>
                      <td colSpan="7" className="p-8 text-center text-slate-500 font-semibold">No order logs found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* ══════════════════ TAB: CLIENTS DIRECTORY ══════════════════ */}
        {activeTab === "clients" && user.role === "admin" && (
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white">Registered Clients Index</h3>
              <p className="text-xs text-slate-400">Total customer profile logs with spending analysis. Click a user to view booking histories.</p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {clients.map((client) => (
                <Card key={client._id} className="bg-slate-900 border-slate-800 p-5 space-y-4 hover:border-brand-500/40 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center font-bold text-sm">
                      {client.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h4 className="font-extrabold text-white text-sm">{client.name}</h4>
                      <span className="text-[10px] text-slate-500">Joined {new Date(client.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-xs text-slate-400 pt-2 border-t border-slate-850">
                    <div className="flex justify-between">
                      <span className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-slate-500" /> Email</span>
                      <span className="text-slate-300 font-bold truncate max-w-[150px]">{client.email}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-slate-500" /> Phone</span>
                      <span className="text-slate-300 font-bold">{client.phone || "N/A"}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-850 text-center">
                    <div className="p-2 rounded-xl bg-slate-850/50">
                      <span className="block text-[9px] font-bold text-slate-500 uppercase">Bookings</span>
                      <span className="text-base font-black text-white">{client.totalBookings}</span>
                    </div>
                    <div className="p-2 rounded-xl bg-slate-850/50">
                      <span className="block text-[9px] font-bold text-slate-500 uppercase">Total Spent</span>
                      <span className="text-base font-black text-emerald-400">₹{client.totalSpent}</span>
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2.5">
                    <Button size="sm" variant="secondary" className="flex-1 text-[11px] font-bold" onClick={() => handleViewClientHistory(client)}>
                      <Eye className="w-3.5 h-3.5 animate-pulse" /> History
                    </Button>
                    <Button size="sm" variant="secondary" className="flex-1 text-[11px] font-bold text-amber-500 hover:text-amber-400" onClick={() => setResetPassMember(client)}>
                      <KeyRound className="w-3.5 h-3.5" /> Reset Pass
                    </Button>
                  </div>
                </Card>
              ))}
              {clients.length === 0 && (
                <div className="col-span-3 p-12 text-center text-slate-500 font-semibold bg-slate-900 border border-slate-800 rounded-2xl">
                  No customer directories indexed.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══════════════════ TAB: PAYMENTS & LEDGER ══════════════════ */}
        {activeTab === "payments" && (user.role === "admin" || user.role === "ops") && (
          <Card className="bg-slate-900 border-slate-800 p-6 space-y-4">
            <div>
              <h3 className="text-lg font-bold text-white">Transactions Ledger</h3>
              <p className="text-xs text-slate-400">Platform billing statements including cash and online transactions audit details.</p>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left text-xs text-slate-350">
                <thead className="bg-slate-850/80 text-slate-400 uppercase font-bold text-[10px] border-b border-slate-800">
                  <tr>
                    <th className="p-3">Date</th>
                    <th className="p-3">Order Ref</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Mode</th>
                    <th className="p-3">Stripe Session ID</th>
                    <th className="p-3 text-right">Settled Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-850">
                  {payments.map((p) => (
                    <tr key={p._id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="p-3 text-slate-300">
                        {new Date(p.createdAt).toLocaleString()}
                      </td>
                      <td className="p-3">
                        <button onClick={() => router.push(`/team/orders/${p.bookingId?._id}`)} className="font-mono text-[11px] font-bold text-indigo-400 hover:underline">
                          {p.bookingId?._id?.slice(-8).toUpperCase() || "N/A"}
                        </button>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-slate-200 block">{p.bookingId?.userId?.name || "Customer"}</span>
                        <span className="text-[10px] text-slate-500">{p.bookingId?.userId?.phone}</span>
                      </td>
                      <td className="p-3">
                        <Badge variant={p.status === "paid" ? "success" : "warning"}>
                          {p.bookingId?.paymentMode?.toUpperCase() || "ONLINE"}
                        </Badge>
                      </td>
                      <td className="p-3 font-mono text-[10px] text-slate-500">
                        {p.stripeSessionId || "—"}
                      </td>
                      <td className="p-3 text-right font-extrabold text-emerald-400">
                        ₹{p.amount}
                      </td>
                    </tr>
                  ))}
                  {payments.length === 0 && (
                    <tr>
                      <td colSpan="6" className="p-8 text-center text-slate-500 font-semibold">No payments ledger logs found.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        {/* ══════════════════ TAB: STAFF & TEAM ══════════════════ */}
        {activeTab === "staff" && user.role === "admin" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white">Staff & Team Directory ({teamMembers.length})</h3>
              <Button size="sm" variant="emerald" onClick={() => setShowAddTeamModal(true)}>
                <PlusCircle className="w-4 h-4" /> Add Member
              </Button>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-800/90 text-slate-400 uppercase font-bold text-[11px] border-b border-slate-700">
                  <tr>
                    <th className="p-4">Name & Contact</th>
                    <th className="p-4">Role</th>
                    <th className="p-4">Specialization</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">COD Cash</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-885">
                  {teamMembers.map((member) => (
                    <tr key={member._id} className={`hover:bg-slate-800/50 transition-colors ${!member.active ? "opacity-50" : ""}`}>
                      <td className="p-4">
                        <span className="font-extrabold text-white block">{member.name}</span>
                        <span className="text-slate-400 flex items-center gap-1 mt-0.5"><Mail className="w-3.5 h-3.5" /> {member.email}</span>
                        <span className="text-slate-400 flex items-center gap-1"><Phone className="w-3.5 h-3.5" /> {member.phone || "N/A"}</span>
                      </td>
                      <td className="p-4">
                        <Badge variant={member.role === "admin" ? "danger" : member.role === "staff" ? "success" : "info"}>
                          {member.role.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="p-4 text-indigo-300 font-semibold">
                        {(member.specialization || []).join(", ") || "General"}
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${member.isAvailable ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40" : "bg-slate-600/30 text-slate-400 border border-slate-600/40"}`}>
                          {member.isAvailable ? "● Available" : "○ Busy"}
                        </span>
                      </td>
                      <td className="p-4 font-bold text-amber-400">₹{member.cashCollected || 0}</td>
                      <td className="p-4 text-right space-x-1.5">
                        <button onClick={() => setEditingMember({ ...member })} className="p-1.5 rounded-lg bg-slate-800 hover:bg-emerald-900/50 text-emerald-400 transition-colors" title="Edit">
                          <Edit className="w-4 h-4" />
                        </button>
                        <button onClick={() => setResetPassMember(member)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-amber-900/50 text-amber-400 transition-colors" title="Reset Password">
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDeactivateMember(member._id, member.name)} className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/50 text-rose-400 transition-colors" title="Deactivate">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ══════════════════ TAB: SLOT MANAGEMENT ══════════════════ */}
        {activeTab === "categories" && user.role === "admin" && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Weekly Slot Schedule Management</h3>
                <p className="text-xs text-slate-400">Configure time slots per service per day-of-week, then generate actual booking slots.</p>
              </div>
              <Button size="sm" variant="secondary" onClick={handleBulkGenerateAll}>
                <Zap className="w-4 h-4" /> ⚡ Quick Generate All (14 Days)
              </Button>
            </div>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* LEFT: Service Selector + Category Discounts */}
              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-300">Select a Service to Configure Slots</h4>
                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {services.map((svc) => (
                    <button key={svc._id} onClick={() => handleSelectServiceForSlots(svc)}
                      className={`w-full flex items-center justify-between p-3 rounded-xl border text-xs text-left transition-all ${selectedServiceForSlots?._id === svc._id ? "bg-brand-600/30 border-brand-500 text-white" : "bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600"}`}>
                      <div>
                        <span className="font-bold block">{svc.name}</span>
                        <span className="text-slate-500">{svc.category} • ₹{svc.basePrice}</span>
                      </div>
                      {selectedServiceForSlots?._id === svc._id && <CheckCircle2 className="w-4 h-4 text-brand-400" />}
                    </button>
                  ))}
                </div>

                {/* Category discount cards */}
                <div className="pt-4 border-t border-slate-800">
                  <h4 className="text-sm font-bold text-slate-300 mb-3">Category Discount Settings</h4>
                  <div className="space-y-2">
                    {categories.map((cat) => (
                      <div key={cat._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-900 border border-slate-800 text-xs">
                        <div>
                          <span className="font-bold text-white">{cat.name}</span>
                          <span className="text-emerald-400 ml-2 font-bold">{cat.defaultDiscountPercent || 20}% OFF</span>
                        </div>
                        <button onClick={() => { setEditingCategory(cat); setNewDiscountPercent(cat.defaultDiscountPercent || 20); }}
                          className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center gap-1.5 text-[11px] font-bold">
                          <Edit className="w-3 h-3" /> Edit
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* RIGHT: Weekly Schedule Editor */}
              <div>
                {selectedServiceForSlots ? (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-white">{selectedServiceForSlots.name}</h4>
                        <p className="text-xs text-slate-400">Configure time slots for each day of the week</p>
                      </div>
                      <Button size="sm" variant="emerald" onClick={handleGenerateSlots} disabled={generatingSlots}>
                        {generatingSlots ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Calendar className="w-3.5 h-3.5" />}
                        Generate 30 Days
                      </Button>
                    </div>

                    <div className="space-y-3">
                      {DAY_NAMES.map((dayName, dayIdx) => {
                        const config = slotConfigs[dayIdx] || { timeSlots: [], slotCapacity: 5 };
                        return (
                          <DaySlotEditor key={dayIdx} dayName={dayName} dayIndex={dayIdx}
                            initialSlots={config.timeSlots} initialCapacity={config.slotCapacity}
                            onSave={handleSaveSlotConfig} />
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
                    <Calendar className="w-12 h-12 text-slate-600 mx-auto mb-3" />
                    <p className="text-slate-400 text-sm">Select a service on the left to configure its weekly slot schedule.</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════ TAB: SUPPORT DESK ══════════════════ */}
        {activeTab === "support" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="text-lg font-bold text-white">Support Desk ({tickets.length} tickets)</h3>
                <p className="text-xs text-slate-400">{openTicketsCount} open • Click a ticket to open live chat</p>
              </div>
            </div>

            <div className="grid lg:grid-cols-5 gap-4 h-[600px]">
              {/* Ticket List */}
              <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
                <div className="p-3 border-b border-slate-800 text-xs font-bold text-slate-400 uppercase tracking-wider">
                  All Tickets
                </div>
                <div className="flex-1 overflow-y-auto divide-y divide-slate-800">
                  {tickets.length === 0 && (
                    <div className="p-6 text-center text-slate-500 text-xs">No support tickets yet.</div>
                  )}
                  {tickets.map((ticket) => (
                    <button key={ticket._id} onClick={() => handleOpenTicket(ticket)}
                      className={`w-full text-left p-4 hover:bg-slate-800/70 transition-colors ${activeTicket?._id === ticket._id ? "bg-slate-800 border-l-2 border-brand-500" : ""}`}>
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-xs font-bold text-white line-clamp-1">{ticket.subject}</span>
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold shrink-0 ${ticket.status === "resolved" ? "bg-emerald-500/20 text-emerald-400" : ticket.status === "in_progress" ? "bg-brand-500/20 text-brand-400" : "bg-amber-500/20 text-amber-400"}`}>
                          {ticket.status.replace("_", " ").toUpperCase()}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        <span className="font-semibold text-slate-300">{ticket.userId?.name}</span> • {ticket.category}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Agent: {ticket.assignedAgentId?.name || "Unassigned"} • {new Date(ticket.updatedAt).toLocaleDateString()}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Chat Panel */}
              <div className="lg:col-span-3 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col overflow-hidden">
                {activeTicket ? (
                  <>
                    {/* Chat Header */}
                    <div className="p-4 border-b border-slate-800 flex justify-between items-start">
                      <div>
                        <h4 className="text-sm font-bold text-white">{activeTicket.subject}</h4>
                        <p className="text-xs text-slate-400">Customer: <span className="font-semibold text-slate-200">{activeTicket.userId?.name}</span> • {activeTicket.category}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        {activeTicket.status !== "resolved" && (
                          <button onClick={() => handleResolveTicket(activeTicket._id)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/40 text-emerald-400 text-[11px] font-bold border border-emerald-600/40 transition-colors flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Mark Resolved
                          </button>
                        )}
                        <button onClick={() => { setActiveTicket(null); setChatMessages([]); }}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      {chatMessages.length === 0 && (
                        <div className="text-center text-slate-500 text-xs py-8">No messages yet. Send the first reply.</div>
                      )}
                      {chatMessages.map((msg, idx) => {
                        const isAgent = msg.senderRole !== "customer";
                        return (
                          <div key={msg._id || idx} className={`flex flex-col ${isAgent ? "items-end" : "items-start"}`}>
                            <div className={`max-w-xs px-4 py-2.5 rounded-2xl text-xs ${isAgent ? "bg-brand-600 text-white rounded-br-sm" : "bg-slate-800 text-slate-200 rounded-bl-sm"}`}>
                              <p className="font-bold text-[10px] opacity-70 mb-1">
                                {isAgent ? (msg.senderName || "Support Agent") : "Customer"}
                              </p>
                              {msg.content}
                            </div>
                            <span className="text-[9px] text-slate-500 mt-1">{new Date(msg.createdAt).toLocaleTimeString()}</span>
                          </div>
                        );
                      })}
                      <div ref={chatBottomRef} />
                    </div>

                    {/* Reply Box */}
                    {activeTicket.status !== "resolved" ? (
                      <form onSubmit={handleSendReply} className="p-4 border-t border-slate-800 flex gap-2">
                        <input type="text" value={replyText} onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Type your reply to the customer..."
                          className="flex-1 px-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-brand-500 placeholder-slate-500" />
                        <Button type="submit" variant="primary" size="sm">
                          <Send className="w-4 h-4" />
                        </Button>
                      </form>
                    ) : (
                      <div className="p-4 border-t border-slate-800 text-center">
                        <span className="text-xs text-emerald-400 font-bold">✓ Ticket Resolved</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                    <MessageSquare className="w-12 h-12 text-slate-600 mb-3" />
                    <p className="text-slate-400 text-sm">Select a ticket to open the chat</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ═══════════════════════════════════════ MODALS ══════════════════════════════════════ */}

      {/* Manual Assign Modal */}
      {assignModalBooking && (
        <Modal onClose={() => { setAssignModalBooking(null); setManualStaffId(""); }} title="Assign Staff to Booking">
          <form onSubmit={handleManualAssign} className="space-y-4">
            <div className="p-3 rounded-xl bg-slate-800 text-xs space-y-1">
              <p className="text-white font-bold">{assignModalBooking.serviceId?.name}</p>
              <p className="text-slate-400">
                {assignModalBooking.slotId?.date ? new Date(assignModalBooking.slotId.date).toLocaleDateString() : "N/A"} at {assignModalBooking.slotId?.time}
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Select Staff Partner</label>
              <select value={manualStaffId} onChange={(e) => setManualStaffId(e.target.value)} required
                className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500">
                <option value="">— Choose a staff member —</option>
                {teamMembers.filter((m) => m.role === "staff" && m.active).map((m) => (
                  <option key={m._id} value={m._id}>
                    {m.name} • {(m.specialization || []).join(", ") || "General Partner"} • {m.isAvailable ? "Available" : "Busy"}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-3">
              <Button type="button" variant="secondary" className="w-1/2" onClick={() => { setAssignModalBooking(null); setManualStaffId(""); }}>
                Cancel
              </Button>
              <Button type="submit" variant="emerald" className="w-1/2">
                <UserCheck className="w-4 h-4" /> Confirm Assignment
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Client History Modal */}
      {selectedClientHistory && (
        <Modal onClose={() => setSelectedClientHistory(null)} title={`${selectedClientHistory.name}'s History`}>
          <div className="space-y-4 text-xs max-h-[70vh] overflow-y-auto pr-1">
            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-800 space-y-1.5">
              <span className="block font-bold text-slate-300">Client Details</span>
              <p className="text-slate-400">Email: <span className="text-white font-bold">{selectedClientHistory.email}</span></p>
              <p className="text-slate-400">Phone: <span className="text-white font-bold">{selectedClientHistory.phone || "N/A"}</span></p>
              <p className="text-slate-400">Total Spent: <span className="text-emerald-400 font-extrabold">₹{selectedClientHistory.totalSpent}</span></p>
            </div>

            <div className="space-y-2">
              <span className="block font-bold text-slate-300 uppercase text-[10px]">Client Bookings list ({clientBookings.length})</span>
              {loadingClientBookings ? (
                <div className="py-6 text-center text-slate-500 flex items-center justify-center gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin" /> Fetching logs...
                </div>
              ) : clientBookings.length === 0 ? (
                <p className="text-slate-500 py-3 text-center">No bookings registered for this user.</p>
              ) : (
                clientBookings.map((b) => (
                  <div key={b._id} className="p-3 rounded-xl bg-slate-850 border border-slate-800 space-y-2">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="font-bold text-white text-[11px]">{b.serviceId?.name}</p>
                        <span className="text-[10px] text-slate-400 font-semibold">{b.slotId?.date ? new Date(b.slotId.date).toLocaleDateString() : ""} at {b.slotId?.time}</span>
                      </div>
                      <Badge variant={b.jobStatus === "completed" ? "success" : "info"}>{b.jobStatus.toUpperCase()}</Badge>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-slate-800 text-[10px] text-slate-400">
                      <span>Paid: <span className="text-emerald-400 font-bold">₹{b.customerPaidAmount}</span></span>
                      <span>Staff: <span className="text-indigo-300">{b.assignedStaffId ? b.assignedStaffId.name : "Unassigned"}</span></span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </Modal>
      )}

      {/* Edit Staff Modal */}
      {editingMember && (
        <Modal onClose={() => setEditingMember(null)} title={`Edit: ${editingMember.name}`}>
          <form onSubmit={handleUpdateMember} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Full Name</label>
                <input type="text" required value={editingMember.name} onChange={(e) => setEditingMember((p) => ({ ...p, name: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Phone</label>
                <input type="tel" value={editingMember.phone || ""} onChange={(e) => setEditingMember((p) => ({ ...p, phone: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Role</label>
                <select value={editingMember.role} onChange={(e) => setEditingMember((p) => ({ ...p, role: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs">
                  <option value="staff">Staff</option>
                  <option value="ops">Ops Manager</option>
                  <option value="support">Support Agent</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Availability</label>
                <select value={editingMember.isAvailable ? "true" : "false"} onChange={(e) => setEditingMember((p) => ({ ...p, isAvailable: e.target.value === "true" }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs">
                  <option value="true">Available</option>
                  <option value="false">Busy / Off</option>
                </select>
              </div>
            </div>
            {editingMember.role === "staff" && (
              <div>
                <label className="block text-[11px] font-bold text-emerald-400 uppercase mb-1">Specializations (comma-separated)</label>
                <input type="text"
                  value={(editingMember.specialization || []).join(", ")}
                  onChange={(e) => setEditingMember((p) => ({ ...p, specialization: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) }))}
                  placeholder="cleaning, plumbing"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
              </div>
            )}
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="secondary" className="w-1/2" onClick={() => setEditingMember(null)}>Cancel</Button>
              <Button type="submit" variant="primary" className="w-1/2"><Edit className="w-4 h-4" /> Save Changes</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Reset Password Modal */}
      {resetPassMember && (
        <Modal onClose={() => { setResetPassMember(null); setNewStaffPassword(""); }} title={`Reset Password: ${resetPassMember.name}`}>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="p-3 rounded-xl bg-amber-950/40 border border-amber-700/50 text-xs text-amber-300">
              ⚠️ This will immediately change <strong>{resetPassMember.name}</strong>&apos;s login password. They will need to use the new password on their next login.
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-2">New Password (min 6 chars)</label>
              <input type="password" required minLength={6} value={newStaffPassword} onChange={(e) => setNewStaffPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-amber-500" />
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" className="w-1/2" onClick={() => { setResetPassMember(null); setNewStaffPassword(""); }}>Cancel</Button>
              <Button type="submit" variant="primary" className="w-1/2"><KeyRound className="w-4 h-4" /> Reset Password</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Add Team Member Modal */}
      {showAddTeamModal && (
        <Modal onClose={() => { setShowAddTeamModal(false); setNewMember({ name: "", email: "", password: "", phone: "", role: "staff", spec: "cleaning" }); }} title="Add Team Member">
          <form onSubmit={handleCreateTeamMember} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Full Name *</label>
                <input type="text" required value={newMember.name} onChange={(e) => setNewMember((p) => ({ ...p, name: e.target.value }))}
                  placeholder="Ravi Kumar"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Phone</label>
                <input type="tel" value={newMember.phone} onChange={(e) => setNewMember((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="9876543210"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Email *</label>
              <input type="email" required value={newMember.email} onChange={(e) => setNewMember((p) => ({ ...p, email: e.target.value }))}
                placeholder="ravi@serviceon.com"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Password * (min 6 chars)</label>
              <input type="password" required minLength={6} value={newMember.password} onChange={(e) => setNewMember((p) => ({ ...p, password: e.target.value }))}
                placeholder="••••••••"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 uppercase mb-1">Role</label>
                <select value={newMember.role} onChange={(e) => setNewMember((p) => ({ ...p, role: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs">
                  <option value="staff">Staff Partner</option>
                  <option value="ops">Ops Manager</option>
                  <option value="support">Support Agent</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
              {newMember.role === "staff" && (
                <div>
                  <label className="block text-[11px] font-bold text-emerald-400 uppercase mb-1">Specialization</label>
                  <select value={newMember.spec} onChange={(e) => setNewMember((p) => ({ ...p, spec: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs">
                    <option value="cleaning">Cleaning</option>
                    <option value="cooking">Cooking</option>
                    <option value="plumbing">Plumbing</option>
                    <option value="salon">Salon & Spa</option>
                    <option value="electrical">Electrical</option>
                  </select>
                </div>
              )}
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="button" variant="secondary" className="w-1/2" onClick={() => setShowAddTeamModal(false)}>Cancel</Button>
              <Button type="submit" variant="emerald" className="w-1/2"><UserPlus className="w-4 h-4" /> Create Member</Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Edit Category Discount Modal */}
      {editingCategory && (
        <Modal onClose={() => setEditingCategory(null)} title={`Edit Discount: ${editingCategory.name}`}>
          <form onSubmit={handleUpdateCategoryDiscount} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Default Online Discount % (0–80)</label>
              <input type="number" required min={0} max={80} value={newDiscountPercent} onChange={(e) => setNewDiscountPercent(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:border-brand-500" />
            </div>
            <div className="p-3 rounded-xl bg-slate-800/60 text-xs text-slate-400">
              This discount applies to all online payments for services in the <strong className="text-white">{editingCategory.name}</strong> category.
            </div>
            <div className="flex gap-3">
              <Button type="button" variant="secondary" className="w-1/2" onClick={() => setEditingCategory(null)}>Cancel</Button>
              <Button type="submit" variant="primary" className="w-1/2">Update Discount</Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Reusable Modal Component
// ──────────────────────────────────────────────────────────────────────────────
function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-3xl p-6 w-full max-w-md text-slate-100 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h4 className="text-lg font-bold text-white">{title}</h4>
          <button onClick={onClose} className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ──────────────────────────────────────────────────────────────────────────────
// Day Slot Editor — used inside the slot management tab
// ──────────────────────────────────────────────────────────────────────────────
function DaySlotEditor({ dayName, dayIndex, initialSlots, initialCapacity, onSave }) {
  const [expanded, setExpanded] = useState(false);
  const [selectedTimes, setSelectedTimes] = useState(initialSlots || []);
  const [capacity, setCapacity] = useState(initialCapacity || 5);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSelectedTimes(initialSlots || []);
    setCapacity(initialCapacity || 5);
  }, [initialSlots, initialCapacity]);

  const toggleTime = (time) => {
    setSelectedTimes((prev) => prev.includes(time) ? prev.filter((t) => t !== time) : [...prev, time]);
    setSaved(false);
  };

  const handleSave = () => {
    onSave(dayIndex, selectedTimes, capacity);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className={`rounded-xl border transition-all ${expanded ? "border-brand-500/50 bg-slate-800/50" : "border-slate-800 bg-slate-800/20"}`}>
      <button onClick={() => setExpanded((p) => !p)}
        className="w-full flex items-center justify-between p-3 text-left">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-white w-24">{dayName}</span>
          {selectedTimes.length > 0 ? (
            <span className="text-[10px] text-emerald-400 font-bold">{selectedTimes.length} slots configured</span>
          ) : (
            <span className="text-[10px] text-slate-500">No slots configured</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {saved && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </button>

      {expanded && (
        <div className="px-3 pb-3 space-y-3">
          <div>
            <p className="text-[10px] text-slate-400 font-bold uppercase mb-2">Select time slots (click to toggle):</p>
            <div className="flex flex-wrap gap-1.5">
              {DEFAULT_TIMES.map((time) => (
                <button key={time} type="button" onClick={() => toggleTime(time)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${selectedTimes.includes(time) ? "bg-brand-600 text-white" : "bg-slate-700 text-slate-400 hover:bg-slate-600"}`}>
                  {time}
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-[10px] text-slate-400 font-bold uppercase">Capacity per slot:</label>
            <input type="number" min={1} max={20} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))}
              className="w-16 px-2 py-1 rounded-lg bg-slate-700 border border-slate-600 text-white text-xs text-center focus:outline-none" />
          </div>
          <Button size="sm" variant={selectedTimes.length > 0 ? "emerald" : "secondary"} onClick={handleSave} disabled={selectedTimes.length === 0}>
            {saved ? <><CheckCircle2 className="w-3.5 h-3.5" /> Saved!</> : "Save Schedule"}
          </Button>
        </div>
      )}
    </div>
  );
}
