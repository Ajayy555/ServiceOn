import React from "react";

export function Card({ children, className = "", ...props }) {
  return (
    <div
      className={`rounded-3xl p-6 transition-all duration-200 border border-slate-800/80 shadow-lg ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
