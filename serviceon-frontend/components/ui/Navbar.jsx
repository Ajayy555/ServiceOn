"use client";

import { API_BASE_URL } from "@/lib/api";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import { useDispatch, useSelector } from "react-redux";
import { setUser, logoutUser } from "@/store/slices/authSlice";
import { Sparkles, User, ShoppingBag, ShieldCheck, LogOut, ChevronDown } from "lucide-react";
import { Button } from "./Button";
import { Logo } from "./Logo";

export function Navbar() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    fetchMe();
  }, []);

  const fetchMe = async () => {
    try {
      const res = await axios.get(API_BASE_URL + "/auth/me", {
        withCredentials: true,
      });
      dispatch(setUser(res.data.user));
    } catch (err) {
      // Unauthenticated
    }
  };

  const handleLogout = async () => {
    try {
      await axios.post(API_BASE_URL + "/auth/logout", {}, { withCredentials: true });
      dispatch(logoutUser());
      router.push("/login");
    } catch (err) {
      dispatch(logoutUser());
    }
  };

  return (
    <header className="sticky top-0 z-40 glass-nav">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Brand Logo */}
        <Link href="/" className="group">
          <Logo />
        </Link>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center gap-8 text-sm font-semibold text-slate-600">
          <Link href="/#services" className="hover:text-brand-600 transition-colors">
            Services Catalog
          </Link>
          <Link href="/#how-it-works" className="hover:text-brand-600 transition-colors">
            How It Works
          </Link>
        </nav>

        {/* User Profile / Auth Actions */}
        <div className="flex items-center gap-3">
          {user ? (
            <div className="relative">
              <button
                onClick={() => setMenuOpen(!menuOpen)}
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition-all border border-slate-200"
              >
                <div className="w-6 h-6 rounded-full bg-brand-600 text-white flex items-center justify-center text-[10px] font-black">
                  {user.name?.charAt(0).toUpperCase()}
                </div>
                <span>{user.name}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {/* Profile Dropdown Menu */}
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-slate-200 py-2 z-50 animate-in fade-in slide-in-from-top-2 text-xs font-semibold text-slate-700">
                  <Link
                    href="/orders"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-slate-50 text-slate-800"
                  >
                    <ShoppingBag className="w-4 h-4 text-brand-600" />
                    My Orders
                  </Link>

                  {(user.role === "admin" || user.role === "ops" || user.role === "staff" || user.role === "support") && (
                    <Link
                      href="/team"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-slate-50 text-brand-600 font-bold"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Team Portal ({user.role})
                    </Link>
                  )}

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-rose-50 text-rose-600 text-left"
                  >
                    <LogOut className="w-4 h-4" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link href="/login">
                <Button variant="secondary" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link href="/register">
                <Button variant="primary" size="sm">
                  Register
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
