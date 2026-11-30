import Link from "next/link";
import { Sparkles, Heart } from "lucide-react";

export function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-400 py-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white">
            <Sparkles className="w-4 h-4" />
          </div>
          <span className="text-xl font-bold text-white tracking-tight">
            Service<span className="text-brand-500">ON</span>
          </span>
        </div>

        <p className="text-sm flex items-center gap-1 text-slate-400">
          Serving Chandigarh, Mohali & Panchkula with <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
        </p>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} ServiceON. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
