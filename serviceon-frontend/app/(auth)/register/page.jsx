"use client";

import { API_BASE_URL } from "@/lib/api";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { useDispatch } from "react-redux";
import { setUser } from "@/store/slices/authSlice";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LocationPicker } from "@/components/ui/LocationPicker";
import { Sparkles, Mail, Lock, User, Phone, AlertCircle, ArrowRight, ShieldCheck } from "lucide-react";

export default function CustomerRegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [address, setAddress] = useState({
    houseNo: "",
    street: "",
    landmark: "",
    city: "Chandigarh",
    pincode: "160017",
    lat: 30.7333,
    lng: 76.7794,
  });
  const [error, setErrorState] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const dispatch = useDispatch();

  const handleRegister = async (e) => {
    e.preventDefault();
    setErrorState("");

    // Phone Number Validation (Indian 10-digit format)
    const phoneRegex = /^[6-9]\d{9}$/;
    if (phone && !phoneRegex.test(phone.replace(/[\s-]/g, ""))) {
      setErrorState("Please enter a valid 10-digit Indian phone number.");
      return;
    }

    setLoading(true);

    try {
      const addressText = address.houseNo
        ? `${address.houseNo}, ${address.street}, ${address.landmark ? address.landmark + ', ' : ''}${address.city} ${address.pincode}`
        : "Sector 17, Chandigarh";

      const payload = {
        name,
        email,
        phone,
        password,
        role: "customer", // Defaults automatically to customer
        addresses: [
          {
            label: "Home",
            houseNo: address.houseNo || "House 123",
            street: address.street || "Sector 17",
            city: address.city || "Chandigarh",
            pincode: address.pincode || "160017",
            lat: address.lat || 30.7333,
            lng: address.lng || 76.7794,
            isDefault: true,
          },
        ],
        location: { type: "Point", coordinates: [address.lng || 76.7794, address.lat || 30.7333] },
      };

      const response = await axios.post(
        API_BASE_URL + "/auth/register",
        payload,
        { withCredentials: true }
      );

      dispatch(setUser(response.data.user));
      router.push("/orders");
    } catch (err) {
      setErrorState(
        err.response?.data?.message || "Registration failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Left Column: Brand Showcase */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-slate-950 text-white flex-col justify-between p-12 overflow-hidden">
        <img
          src="https://images.unsplash.com/photo-1556910103-1c02745aae4d?auto=format&fit=crop&w=1200&q=80"
          alt="ServiceON Gourmet Chef"
          className="absolute inset-0 w-full h-full object-cover opacity-25"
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

        <div className="relative z-10 space-y-4 max-w-lg">
          <h2 className="text-4xl font-black text-white leading-tight">
            Join Thousands of Happy Homes in Chandigarh Tricity
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            Create your customer account to enjoy 20% discount on online payments, 30-minute staff dispatch, and 100% satisfaction guarantee.
          </p>
        </div>

        <div className="relative z-10 text-xs text-slate-500">
          © {new Date().getFullYear()} ServiceON. All rights reserved.
        </div>
      </div>

      {/* Right Column: Customer Register Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 overflow-y-auto">
        <div className="w-full max-w-md space-y-6 my-auto">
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
              Create Customer Account
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Quick 1-minute registration to book doorstep home services
            </p>
          </div>

          <Card className="bg-white border-slate-200 p-8 shadow-xl">
            {error && (
              <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-3 text-rose-600 text-xs font-semibold">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Rahul Sharma"
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-600 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rahul@example.com"
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-600 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Mobile Number (India +91)
                </label>
                <div className="relative">
                  <Phone className="w-5 h-5 absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-slate-300 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-brand-600 text-xs font-medium"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Create Password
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

              {/* Optional Primary Address Setup */}
              <div className="pt-2">
                <label className="block text-xs font-bold text-slate-700 uppercase mb-2">
                  Default Delivery Address
                </label>
                <LocationPicker value={address} onChange={setAddress} />
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full py-3 text-sm font-bold mt-2"
                variant="primary"
              >
                {loading ? "Creating Account..." : "Complete Registration"}
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </form>

            <div className="mt-6 pt-6 border-t border-slate-100 text-center text-xs text-slate-500">
              Already have an account?{" "}
              <Link href="/login" className="text-brand-600 font-bold hover:underline">
                Sign In here
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
