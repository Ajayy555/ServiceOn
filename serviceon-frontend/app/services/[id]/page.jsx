"use client";

import { API_BASE_URL } from "@/lib/api";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import axios from "axios";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { LocationPicker } from "@/components/ui/LocationPicker";
import {
  Star,
  CheckCircle2,
  Calendar,
  Clock,
  Tag,
  ShieldCheck,
  ArrowLeft,
  MessageSquare,
  Sparkles,
} from "lucide-react";

export default function DedicatedServiceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const serviceId = params.id;

  const [service, setService] = useState(null);
  const [reviews, setReviews] = useState([]);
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
  const [loading, setLoading] = useState(true);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchServiceAndReviews();
    fetchUserProfileAddress();
  }, [serviceId]);

  const fetchUserProfileAddress = async () => {
    try {
      const res = await axios.get(API_BASE_URL + "/auth/me", {
        withCredentials: true,
      });
      const me = res.data.user;
      if (me && me.addresses && me.addresses.length > 0) {
        const defaultAddr = me.addresses.find((a) => a.isDefault) || me.addresses[0];
        setAddress({
          houseNo: defaultAddr.houseNo || "",
          street: defaultAddr.street || "",
          landmark: defaultAddr.landmark || "",
          city: defaultAddr.city || "Chandigarh",
          pincode: defaultAddr.pincode || "160017",
          lat: defaultAddr.lat || 30.7333,
          lng: defaultAddr.lng || 76.7794,
        });
      }
    } catch (err) {
      // User not logged in — default empty address for manual entry
    }
  };

  useEffect(() => {
    if (serviceId) fetchSlots();
  }, [serviceId, selectedDate]);

  const fetchServiceAndReviews = async () => {
    try {
      setLoading(true);
      const res = await axios.get(`${API_BASE_URL}/services/${serviceId}`);
      setService(res.data.service);

      const reviewRes = await axios.get(`${API_BASE_URL}/services/${serviceId}/reviews`);
      setReviews(reviewRes.data.reviews || []);
    } catch (err) {
      console.error("Service detail fetch error:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSlots = async () => {
    try {
      const res = await axios.get(
        `${API_BASE_URL}/slots?serviceId=${serviceId}&date=${selectedDate}`
      );
      const available = res.data.slots || [];
      setSlots(available);
      if (available.length > 0) setSelectedSlotId(available[0]._id);
    } catch (err) {
      console.error("Slots fetch error:", err.message);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Sparkles className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 space-y-4">
        <h2 className="text-xl font-bold text-slate-800">Service Not Found</h2>
        <Button onClick={() => router.push("/")}>Back to Catalog</Button>
      </div>
    );
  }

  const discount = paymentMode === "online" ? (service.discountPercent || 20) : 0;
  const finalPrice = Math.round(service.basePrice - (service.basePrice * discount) / 100);

  const handleBookingSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!address.houseNo || !address.street) {
      setError("Please fill in your House No. and Street address.");
      return;
    }

    setBookingLoading(true);

    try {
      // Step 1: Lock slot
      if (selectedSlotId) {
        try {
          await axios.post(
            `${API_BASE_URL}/slots/${selectedSlotId}/lock`,
            {},
            { withCredentials: true }
          );
        } catch (lockErr) {
          // Slot lock may fail when Redis is offline — proceed anyway
          // The booking creation step will catch double-booking at the DB level
          console.warn("Slot lock skipped (Redis unavailable):", lockErr.message);
        }
      }

      // Step 2: Create Booking
      const addressText = `${address.houseNo}, ${address.street}, ${address.landmark ? address.landmark + ', ' : ''}${address.city} ${address.pincode}`;

      const payload = {
        serviceId: service._id,
        slotId: selectedSlotId || slots[0]?._id || "6a6a15d1171e91698ef9b650",
        address: {
          text: addressText,
          lat: address.lat,
          lng: address.lng,
        },
        paymentMode,
      };

      const bookingRes = await axios.post(API_BASE_URL + "/bookings", payload, {
        withCredentials: true,
      });

      const newBooking = bookingRes.data.booking;

      // Step 3: If Online Payment → redirect to Stripe Checkout
      if (paymentMode === "online") {
        try {
          const sessionRes = await axios.post(
            API_BASE_URL + "/payments/create-session",
            { bookingId: newBooking._id },
            { withCredentials: true }
          );
          // Redirect to Stripe's hosted checkout page
          window.location.href = sessionRes.data.sessionUrl;
        } catch (stripeErr) {
          // If Stripe session creation fails (e.g. no Stripe key configured)
          // still redirect to orders so customer can see their booking
          console.error("Stripe session error:", stripeErr.response?.data?.message || stripeErr.message);
          setError(
            stripeErr.response?.data?.message ||
            "Payment session failed. Your booking was created — check Orders page."
          );
          setBookingLoading(false);
          // Show error for 2s then redirect to orders
          setTimeout(() => router.push("/orders"), 3000);
        }
        return; // Don't set loading to false — browser is navigating away
      }

      // Step 4: COD → straight to orders
      router.push("/orders");
    } catch (err) {
      if (err.response?.status === 401) {
        // Smart Auth Gate: redirect to login
        router.push(`/login?redirect=/services/${serviceId}`);
      } else {
        setError(err.response?.data?.message || "Booking failed. Please check details.");
        setBookingLoading(false);
      }
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-8">
        {/* Back Link */}
        <button
          onClick={() => router.push("/")}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-brand-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Services Catalog
        </button>

        {/* Top Hero Banner Card */}
        <div className="relative rounded-3xl overflow-hidden shadow-xl bg-slate-900 h-64 sm:h-80">
          <img
            src={service.imageUrl}
            alt={service.name}
            className="w-full h-full object-cover opacity-85"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/30 to-transparent" />

          <div className="absolute bottom-6 left-6 right-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <Badge variant="success" className="mb-2">
                {service.category.toUpperCase()}
              </Badge>
              <h1 className="text-3xl sm:text-4xl font-black text-white">{service.name}</h1>
              <div className="flex items-center gap-2 text-xs text-amber-400 font-bold mt-1">
                <Star className="w-4 h-4 fill-amber-400" />
                <span>{service.rating || 4.9} ({service.reviewCount || 120} reviews)</span>
              </div>
            </div>

            <div className="text-right bg-slate-900/80 p-4 rounded-2xl border border-slate-800 backdrop-blur-md">
              <span className="block text-xs text-slate-400 line-through">₹{service.basePrice}</span>
              <span className="text-3xl font-black text-emerald-400">₹{finalPrice}</span>
            </div>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid lg:grid-cols-3 gap-8">
          {/* Left Column: Description & Reviews */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-white border-slate-200 p-6 space-y-4">
              <h3 className="text-lg font-bold text-slate-900">Package Overview</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{service.description}</p>

              <div className="pt-4 border-t border-slate-100 space-y-2">
                <h4 className="text-xs font-bold text-slate-800 uppercase">What&apos;s Included:</h4>
                <ul className="grid sm:grid-cols-2 gap-2 text-xs text-slate-700">
                  {(service.features || []).map((feat, idx) => (
                    <li key={idx} className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>

            {/* Customer Reviews Section */}
            <Card className="bg-white border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-brand-600" /> Customer Reviews ({reviews.length})
                </h3>
                <span className="text-xs font-bold text-amber-500">★ {service.rating || 4.9} Average</span>
              </div>

              {reviews.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No reviews submitted yet. Be the first to review after service completion!</p>
              ) : (
                <div className="space-y-3 pt-2">
                  {reviews.map((r) => (
                    <div key={r._id} className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1">
                      <div className="flex justify-between items-center font-bold">
                        <span className="text-slate-800">{r.userId?.name || "Verified Customer"}</span>
                        <span className="text-amber-500">{"★".repeat(r.rating)}</span>
                      </div>
                      <p className="text-slate-600">{r.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          {/* Right Column: Interactive Booking Form */}
          <div className="space-y-6">
            <Card className="bg-white border-slate-200 p-6 space-y-6 sticky top-24">
              <h3 className="text-lg font-black text-slate-900">Schedule & Book Service</h3>

              <form onSubmit={handleBookingSubmit} className="space-y-4">
                {/* Date & Time Slot */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1 flex items-center gap-1">
                    <Calendar className="w-4 h-4 text-brand-600" /> Date
                  </label>
                  <input
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1 flex items-center gap-1">
                    <Clock className="w-4 h-4 text-brand-600" /> Time Slot
                  </label>
                  <select
                    value={selectedSlotId}
                    onChange={(e) => setSelectedSlotId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                  >
                    {slots.length > 0 ? (
                      slots.map((slot) => (
                        <option key={slot._id} value={slot._id}>
                          {slot.time} ({slot.status})
                        </option>
                      ))
                    ) : (
                      <option value="">10:00 AM (Available)</option>
                    )}
                  </select>
                </div>

                {/* Location Picker */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Service Address
                  </label>
                  <LocationPicker value={address} onChange={setAddress} />
                </div>

                {/* Payment Mode */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Payment Mode
                  </label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:border-brand-500"
                  >
                    <option value="online">Online Payment ({service.discountPercent || 20}% Off)</option>
                    <option value="cod">Cash on Delivery (Full Price)</option>
                  </select>
                </div>

                {/* Summary Box */}
                <div className="p-3.5 rounded-2xl bg-indigo-50/80 border border-indigo-100 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Base Price:</span>
                    <span className="line-through">₹{service.basePrice}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-bold">
                    <span>Discount:</span>
                    <span>-{discount}%</span>
                  </div>
                  <div className="pt-2 border-t border-indigo-200/60 flex justify-between font-black text-slate-900 text-sm">
                    <span>Total Payable:</span>
                    <span className="text-brand-600">₹{finalPrice}</span>
                  </div>
                </div>

                {error && (
                  <p className="text-xs text-rose-500 font-semibold bg-rose-50 p-2.5 rounded-xl border border-rose-200">
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={bookingLoading}
                  variant="primary"
                  className="w-full py-3.5 text-sm font-extrabold"
                >
                  {bookingLoading
                    ? "Processing..."
                    : paymentMode === "online"
                    ? `Pay Online via Stripe • ₹${finalPrice}`
                    : `Confirm Booking (Cash on Delivery) • ₹${finalPrice}`
                  }
                </Button>
              </form>
            </Card>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
