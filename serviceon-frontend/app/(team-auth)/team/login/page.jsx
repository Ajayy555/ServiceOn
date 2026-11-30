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
import { Sparkles, Mail, Lock, ShieldCheck, AlertCircle } from "lucide-react";

export default function EnterpriseTeamLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setErrorState] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const dispatch = useDispatch();

  const handleTeamLogin = async (e) => {
    e.preventDefault();
    setErrorState("");
    setLoading(true);

    try {
      const response = await axios.post(
        API_BASE_URL + "/auth/login",
        { email, password },
        { withCredentials: true }
      );

      const user = response.data.user;

      if (user.role === "customer") {
        setErrorState("Access Denied: This portal is strictly for Admin, Ops, Support, and Staff members.");
        setLoading(false);
        return;
      }

      dispatch(setUser(user));
      router.push("/team");
    } catch (err) {
      setErrorState(err.response?.data?.message || "Team login failed.");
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
            Service<span className="text-brand-500">ON</span> Team Portal
          </h2>
          <p className="text-xs text-slate-400">
            Enterprise Sign In for Admin, Ops Managers, Support Agents & Staff
          </p>
        </div>

        <Card className="bg-slate-900 border-slate-800 text-slate-100 p-8 shadow-2xl space-y-6">
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-400 text-xs font-semibold">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleTeamLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">
                Work Email Address
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3.5 top-3 text-slate-500" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@serviceon.com"
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 text-xs font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3.5 top-3 text-slate-500" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-11 pr-4 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-brand-500 text-xs font-medium"
                />
              </div>
            </div>

            <Button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-xs font-bold mt-2"
              variant="primary"
            >
              {loading ? "Authenticating..." : "Sign In to Team Dashboard"}
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-800 text-center text-xs text-slate-500">
            Need internal team access?{" "}
            <Link href="/team/register" className="text-brand-400 font-bold hover:underline">
              Register Team Account
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
