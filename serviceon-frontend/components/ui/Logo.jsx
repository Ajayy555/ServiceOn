"use client";

import React from "react";

export function Logo({ className = "", light = false, subtext = "Chandigarh / Tricity" }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      {/* Premium Wrench + Sparkle SVG Icon */}
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-transform duration-300 hover:scale-105 ${
        light 
          ? "bg-slate-900 shadow-slate-900/10 border border-slate-800" 
          : "bg-gradient-to-tr from-brand-600 to-indigo-500 shadow-indigo-200"
      }`}>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-5 h-5 text-white"
        >
          {/* Wrench Path */}
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          {/* Sparkle Path */}
          <path d="M9 3l1.5 1.5L12 3l-1.5-1.5L9 3z" fill="currentColor" stroke="none" />
          <path d="M21 12l1 1-1 1-1-1 1-1z" fill="currentColor" stroke="none" />
        </svg>
      </div>

      <div>
        <span className={`text-2xl font-extrabold tracking-tight ${light ? "text-white" : "text-slate-900"}`}>
          Service<span className="text-brand-600">ON</span>
        </span>
        {subtext && (
          <span className={`block text-[9px] uppercase tracking-wider font-extrabold ${light ? "text-indigo-400" : "text-emerald-600"}`}>
            {subtext}
          </span>
        )}
      </div>
    </div>
  );
}
