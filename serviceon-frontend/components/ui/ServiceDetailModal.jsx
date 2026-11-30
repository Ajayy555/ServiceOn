"use client";

import { API_BASE_URL } from "@/lib/api";

import { useState, useEffect } from "react";
import axios from "axios";
import { X, Star, CheckCircle2, Calendar, Clock, Tag, ShieldCheck } from "lucide-react";
import { Button } from "./Button";
import { Badge } from "./Badge";
import { LocationPicker } from "./LocationPicker";

export function ServiceDetailModal({ service, onClose, onBookingSuccess }) {
  const [selectedDate, setSelectedDate] = useState("2026-08-05");
  const [slots, setSlots] = useState([]);
  const [selectedSlotId, setSelectedSlotId] = useState("");
  const [paymentMode, setPaymentMode] = useState("online");
  const [address, setAddress] = useState({
    houseNo: "",
    street: "",
    landmark: "",
    city: "Chandigarh",
    pincode: "160017",
    lat: 30.7333,
    lng: 76.7794,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSlots();
  }, [selectedDate]);

  const fetchSlots = async () => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/slots?serviceId=${service._id}&date=${selectedDate}`,
        { withCredentials: true }
      );
      const available = res.data.slots || [];
      setSlots(available);
      if (available.length > 0) setSelectedSlotId(available[0]._id);
    } catch (err) {
      console.error("Slots fetch error:", err.message);
    }
  };

  const discount = paymentMode === "online" ? (service.discountPercent || 20) : 0;
  const finalPrice = Math.round(service.basePrice - (service.basePrice * discount) / 100);

  const handleSubmitBooking = async (e) => {
    e.preventDefault();
    setError("");

    if (!address.houseNo || !address.street) {
      setError("Please fill in your House No. and Street address.");
      return;
    }

    setLoading(true);

    try {
      // Step 1: Lock slot if selected
      if (selectedSlotId) {
        await axios.post(
          `${API_BASE_URL}/slots/${selectedSlotId}/lock`,
          {},
          { withCredentials: true }
        );
      }

      // Step 2: Create Booking
      const addressText = `${address.houseNo}, ${address.street}, ${address.landmark ? address.landmark + ', ' : ''}${address.city} ${address.pincode}`;

      const payload = {
        serviceId: service._id,
        slotId: selectedSlotId || "6a6a15d1171e91698ef9b650",
        address: {
          text: addressText,
          lat: address.lat,
          lng: address.lng,
        },
        paymentMode,
      };

      const res = await axios.post(API_BASE_URL + "/bookings", payload, {
        withCredentials: true,
      });

      onBookingSuccess(res.data.booking);
    } catch (err) {
      setError(
        err.response?.data?.message || "Booking failed. Please sign in or register first."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl my-8 border border-slate-100 animate-in fade-in zoom-in-95">
        {/* Banner Image Header */}
        <div className="relative h-56 sm:h-64 w-full bg-slate-900">
          <img
            src={service.imageUrl}
            alt={service.name}
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-6 right-6 flex justify-between items-end">
            <div>
              <Badge variant="success" className="mb-2">
                {service.category.toUpperCase()}
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-black text-white">{service.name}</h2>
              <div className="flex items-center gap-2 text-xs text-amber-400 font-bold mt-1">
                <Star className="w-4 h-4 fill-amber-400" />
                <span>{service.rating || 4.9} ({service.reviewCount || 120} reviews)</span>
              </div>
            </div>

            <div className="text-right">
              <span className="block text-xs text-slate-300 line-through">₹{service.basePrice}</span>
              <span className="text-2xl font-black text-emerald-400">₹{finalPrice}</span>
            </div>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-6 sm:p-8 space-y-6">
          <p className="text-sm text-slate-600 leading-relaxed">{service.description}</p>

          {/* Features Checklist */}
          <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200/80">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">What&apos;s Included:</h4>
            <ul className="grid sm:grid-cols-2 gap-2 text-xs text-slate-700">
              {(service.features || []).map((feat, idx) => (
                <li key={idx} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <form onSubmit={handleSubmitBooking} className="space-y-6">
            {/* Date & Time Slot Picker */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-brand-600" /> Select Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-brand-600" /> Time Slot
                </label>
                <select
                  value={selectedSlotId}
                  onChange={(e) => setSelectedSlotId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                >
                  {slots.length > 0 ? (
                    slots.map((slot) => (
                      <option key={slot._id} value={slot._id}>
                        {slot.time} ({slot.status})
                      </option>
                    ))
                  ) : (
                    <option value="">10:00 AM (Default Available)</option>
                  )}
                </select>
              </div>
            </div>

            {/* Address Location Picker */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                Service Address (Chandigarh / Tricity)
              </label>
              <LocationPicker value={address} onChange={setAddress} />
            </div>

            {/* Payment Mode & Confirmation Summary Box */}
            <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-100 space-y-3">
              <div className="flex justify-between items-center text-xs font-bold text-slate-700">
                <span>Select Payment Mode:</span>
                <select
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-indigo-200 text-xs font-bold text-brand-600 focus:outline-none"
                >
                  <option value="online">Online Payment ({service.discountPercent || 20}% Off)</option>
                  <option value="cod">Cash on Delivery (Full Price)</option>
                </select>
              </div>

              <div className="pt-2 border-t border-indigo-200/60 flex justify-between items-center">
                <span className="text-xs font-bold text-slate-600">Total Payable:</span>
                <span className="text-xl font-extrabold text-brand-600">₹{finalPrice}</span>
              </div>
            </div>

            {error && (
              <p className="text-xs text-rose-500 font-semibold bg-rose-50 p-3 rounded-xl border border-rose-200">
                {error}
              </p>
            )}

            <Button
              type="submit"
              disabled={loading}
              variant="primary"
              className="w-full py-3.5 text-base font-extrabold"
            >
              {loading ? "Processing Booking..." : `Confirm Booking • ₹${finalPrice}`}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
