"use client";

import { API_BASE_URL } from "@/lib/api";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import axios from "axios";
import { CheckCircle2, Sparkles, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/Button";

export default function PaymentSuccessPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
      <PaymentSuccessContent />
    </Suspense>
  );
}

function PaymentSuccessContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const bookingId = searchParams.get("bookingId");
  const [booking, setBooking] = useState(null);
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (!bookingId) return;
    // Fetch booking details to show confirmation info
    axios
      .get(`${API_BASE_URL}/bookings/${bookingId}`, { withCredentials: true })
      .then((res) => setBooking(res.data.booking))
      .catch(() => {}); // silent fail — just show generic success
  }, [bookingId]);

  // Auto-redirect countdown
  useEffect(() => {
    if (countdown <= 0) {
      router.push("/orders");
      return;
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown, router]);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4">
      {/* Animated background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-brand-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-slate-900 border border-slate-800 rounded-3xl p-8 text-center space-y-6 shadow-2xl">
          {/* Success Icon */}
          <div className="flex justify-center">
            <div className="w-20 h-20 rounded-full bg-emerald-500/20 border-2 border-emerald-500 flex items-center justify-center animate-bounce">
              <CheckCircle2 className="w-10 h-10 text-emerald-400" />
            </div>
          </div>

          {/* Heading */}
          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-400" />
              <span className="text-xs font-bold text-brand-400 uppercase tracking-widest">
                Payment Confirmed
              </span>
            </div>
            <h1 className="text-3xl font-black text-white">Payment Successful! 🎉</h1>
            <p className="text-slate-400 text-sm">
              Your service has been booked and payment received. We&apos;re matching you with the best available professional.
            </p>
          </div>

          {/* Booking info */}
          {booking && (
            <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700 text-left space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-400">Service</span>
                <span className="text-white font-bold">{booking.serviceId?.name || "Home Service"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Amount Paid</span>
                <span className="text-emerald-400 font-extrabold">₹{booking.customerPaidAmount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Payment</span>
                <span className="text-emerald-400 font-bold">✓ Online • Confirmed</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Booking ID</span>
                <span className="text-slate-300 font-mono text-xs">{booking._id?.slice(-8)}</span>
              </div>
            </div>
          )}

          {/* What happens next */}
          <div className="p-4 rounded-2xl bg-brand-600/10 border border-brand-500/30 text-left space-y-2">
            <p className="text-xs font-bold text-brand-400 uppercase tracking-wider">What happens next?</p>
            <ul className="space-y-1 text-xs text-slate-300">
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                AI dispatch engine is finding your nearest specialist
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-400 shrink-0" />
                You&apos;ll see live status updates in My Orders
              </li>
              <li className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
                Staff will confirm the booking within 30 minutes
              </li>
            </ul>
          </div>

          {/* CTA */}
          <Button
            variant="primary"
            className="w-full"
            onClick={() => router.push("/orders")}
          >
            View My Orders
            <ArrowRight className="w-4 h-4" />
          </Button>

          <p className="text-xs text-slate-500">
            Redirecting to orders in{" "}
            <span className="font-bold text-slate-400">{countdown}s</span>…
          </p>
        </div>
      </div>
    </div>
  );
}
