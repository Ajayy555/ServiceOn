import React from "react";

export function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  disabled = false,
  ...props
}) {
  const baseStyles =
    "font-semibold rounded-xl transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]";

  const variants = {
    primary:
      "bg-gradient-to-r from-brand-600 to-indigo-600 text-white shadow-lg shadow-indigo-200 hover:shadow-indigo-300 hover:from-brand-700 hover:to-indigo-700",
    secondary:
      "bg-slate-100 text-slate-700 hover:bg-slate-200 border border-slate-200",
    emerald:
      "bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-emerald-100 hover:from-emerald-600 hover:to-teal-700",
    danger:
      "bg-rose-500 text-white hover:bg-rose-600 shadow-md shadow-rose-100",
    outline:
      "border-2 border-brand-600 text-brand-600 hover:bg-brand-50",
  };

  const sizes = {
    sm: "px-3 py-1.5 text-xs",
    md: "px-5 py-2.5 text-sm",
    lg: "px-7 py-3.5 text-base font-bold",
  };

  return (
    <button
      disabled={disabled}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${
        sizes[size] || sizes.md
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
