"use client";

import { API_BASE_URL } from "@/lib/api";

import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { useDispatch } from "react-redux";
import { setUser } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Sparkles, Mail, Lock, AlertCircle, ArrowRight, ShieldCheck, Star } from "lucide-react";

export default function CustomerLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <CustomerLoginForm />
    </Suspense>
  );
}

function CustomerLoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setErrorState] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "/orders";
  const dispatch = useDispatch();

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorState("");
    setLoading(true);

    try {
      const response = await axios.post(
        API_BASE_URL + "/auth/login",
        { email, password },
        { withCredentials: true }
      );

      dispatch(setUser(response.data.user));
      router.push(redirectTarget);
    } catch (err) {
      setErrorState(
        err.response?.data?.message || "Login failed. Please check your credentials."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left Column: Visual Brand Showcase */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-950 text-white flex-col justify-between p-12 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1200&q=80"
          alt="ServiceON Home"
          className="absolute inset-0 w-full h-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />

        <div className="relative z-10">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center text-white">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-2xl font-black text-white tracking-tight">
              Service<span className="text-brand-500">ON</span>
            </span>
          </Link>
        </div>

        <div className="relative z-10 space-y-6 max-w-lg">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 bg-amber-400/10 border border-amber-400/30 px-3 py-1.5 rounded-full w-fit">
            <Star className="w-4 h-4 fill-amber-400" />
            <span>4.9★ Rated Doorstep Service in Chandigarh</span>
          </div>

          <h2 className="text-4xl font-black text-white leading-tight">
            Welcome Back to Your Home Services Hub
          </h2>

          <p className="text-sm text-slate-300 leading-relaxed">
            Log in to manage active home bookings, track staff arrival in real time, and view your 20% online discount receipts.
          </p>

          <div className="flex items-center gap-6 pt-4 border-t border-slate-800 text-xs font-semibold text-slate-400">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> 100% Verified Staff
            </div>
            <div>•</div>
            <div>Instant 30km AI Matching</div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} ServiceON. Serving Chandigarh, Mohali & Panchkula.
        </div>
      </div>

      {/* Right Column: Customer Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-8">
          <div>
            <Link href="/" className="lg:hidden inline-flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white">
                <Sparkles className="w-4 h-4" />
              </div>
              <span className="text-xl font-bold text-slate-900">
                Service<span className="text-brand-600">ON</span>
              </span>
            </Link>

            <h2 className="text-3xl font-black text-slate-900 tracking-tight">
              Customer Sign In
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Enter your email and password to access your bookings
            </p>
          </div>

          <Card className="bg-white border-slate-200 p-8 shadow-xl">
            {error && (
              <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-600 text-xs font-semibold">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-600 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-600 text-xs font-medium"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full py-3 text-sm font-bold"
                variant="primary"
              >
                {loading ? "Signing in..." : "Sign In to My Account"}
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-100 text-center text-xs text-slate-500">
              New to ServiceON?{" "}
              <Link href="/register" className="text-brand-600 font-bold hover:underline">
                Create a Customer Account
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
