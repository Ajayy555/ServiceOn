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
import { Sparkles, Mail, Lock, User, ShieldCheck, AlertCircle } from "lucide-react";

export default function EnterpriseTeamRegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("staff");
  const [specialization, setSpecialization] = useState("cleaning");
  const [error, setErrorState] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const dispatch = useDispatch();

  const handleTeamRegister = async (e) => {
    e.preventDefault();
    setErrorState("");
    setLoading(true);

    try {
      const payload = {
        name,
        email,
        password,
        role,
        ...(role === "staff" && {
          specialization: [specialization],
          location: { type: "Point", coordinates: [76.7794, 30.7333] },
        }),
      };

      const response = await axios.post(
        API_BASE_URL + "/auth/register",
        payload,
        { withCredentials: true }
      );

      dispatch(setUser(response.data.user));
      router.push("/team");
    } catch (err) {
      setErrorState(err.response?.data?.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-brand-600 text-white shadow-xl shadow-brand-500/30">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-3xl font-black text-white tracking-tight">
            Register Internal Team Account
          </h2>
          <p className="text-xs text-slate-400">
            Create an Admin, Ops, Support, or Staff Partner profile
          </p>
        </div>

        <Card className="bg-slate-900 border-slate-800 text-slate-100 p-8 shadow-2xl space-y-4">
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-xs font-semibold">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleTeamRegister} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ravi Kumar"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ravi@serviceon.com"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Assign Team Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white text-xs focus:outline-none focus:border-brand-500"
              >
                <option value="staff">Service Staff / Partner</option>
                <option value="support">Support Agent</option>
                <option value="ops">Ops Manager</option>
              </select>
            </div>

            {role === "staff" && (
              <div>
                <label className="block text-xs font-bold text-emerald-400 uppercase mb-1">Staff Specialization</label>
                <select
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-emerald-500/50 text-white text-xs focus:outline-none focus:border-emerald-400"
                >
                  <option value="cleaning">Cleaning Specialist</option>
                  <option value="cooking">Cooking Specialist</option>
                  <option value="plumbing">Plumbing Specialist</option>
                  <option value="salon">Salon & Spa Specialist</option>
                  <option value="electrical">Electrical Specialist</option>
                </select>
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full py-3 text-xs font-bold mt-2" variant="primary">
              {loading ? "Creating..." : "Register Team Account"}
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-800 text-center text-xs text-slate-500">
            Already registered?{" "}
            <Link href="/team/login" className="text-brand-400 font-bold hover:underline">
              Team Sign In
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
