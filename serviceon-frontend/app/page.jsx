"use client";

import { API_BASE_URL } from "@/lib/api";

import { useState, useEffect } from "react";
import Link from "next/link";
import axios from "axios";
import { Navbar } from "@/components/ui/Navbar";
import { Footer } from "@/components/ui/Footer";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import {
  Sparkles,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Star,
  MapPin,
  Utensils,
  Wrench,
  Scissors,
  Zap,
  Tag,
  ArrowRight,
  Eye,
} from "lucide-react";
import dynamic from "next/dynamic";
const AIAgentWidget = dynamic(
  () => import("@/components/ai/AIAgentWidget").then((mod) => mod.AIAgentWidget),
  { ssr: false }
);

const ICON_MAP = {
  Sparkles: Sparkles,
  Utensils: Utensils,
  Wrench: Wrench,
  Scissors: Scissors,
  Zap: Zap,
};

export default function LandingPage() {
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [activeCategory, setActiveCategory] = useState("all");

  // Interactive "How It Works" active step state
  const [activeStep, setActiveStep] = useState(0);

  useEffect(() => {
    fetchCategoriesAndServices();
  }, []);

  const fetchCategoriesAndServices = async () => {
    try {
      const catRes = await axios.get(API_BASE_URL + "/categories");
      setCategories(catRes.data.categories || []);

      const svcRes = await axios.get(API_BASE_URL + "/services");
      setServices(svcRes.data.services || []);
    } catch (err) {
      console.error("Fetch error:", err.message);
    }
  };

  const filteredServices = activeCategory === "all"
    ? services
    : services.filter((s) => s.category === activeCategory);

  const HOW_IT_WORKS_STEPS = [
    {
      title: "1. Browse & Select Service",
      desc: "Explore verified packages (Cleaning, Cooking, Repair, Salon) with dynamic discounts.",
      preview: "Select from 10+ doorstep packages in Chandigarh Tricity.",
    },
    {
      title: "2. Lock Slot & Input Location",
      desc: "Use HTML5 GPS location detect and select your preferred date & time slot.",
      preview: "Slot locked for 5 mins in Redis during checkout.",
    },
    {
      title: "3. 30km AI Auto-Matching",
      desc: "Our engine automatically pairs your booking with the nearest available specialist.",
      preview: "Staff accepts job offer in under 3 minutes.",
    },
    {
      title: "4. Doorstep Service & Review",
      desc: "Track live status updates and leave a rating & review upon service completion.",
      preview: "100% satisfaction guaranteed with transparent payout.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar />

      {/* 🖼️ Hero Section with High-Res Cover Image & Overlay */}
      <section className="relative pt-16 pb-24 md:pt-24 md:pb-32 overflow-hidden bg-slate-950 text-white">
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1600&q=80"
            alt="ServiceON Home Services"
            className="w-full h-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950 via-slate-950/80 to-transparent" />
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-600/30 border border-brand-500/50 text-brand-300 text-xs font-bold mb-6 backdrop-blur-md">
              <Tag className="w-3.5 h-3.5 text-brand-400" />
              <span>Special Offer: Up to 25% Off on Online Payments!</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.15]">
              Premium Doorstep Home Services in{" "}
              <span className="gradient-text">Chandigarh Tricity</span>
            </h1>

            <p className="mt-6 text-lg text-slate-300 leading-relaxed">
              Book background-verified home cleaning, cooking, plumbing, salon & electrician professionals.
              AI 30km radius dispatch, transparent pricing, and 100% satisfaction guarantee.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a href="#services">
                <Button size="lg" variant="primary">
                  Explore Services
                  <ArrowRight className="w-5 h-5 ml-1" />
                </Button>
              </a>
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-400 px-4 py-3">
                <MapPin className="w-4 h-4 text-emerald-400" />
                Chandigarh • Mohali • Panchkula
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Dynamic Services Section */}
      <section id="services" className="py-16 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center mb-10">
          <Badge variant="info">Backend Dynamic Catalog</Badge>
          <h2 className="text-3xl font-extrabold text-slate-900 mt-2">
            Select a Service Category
          </h2>
        </div>

        {/* Dynamic Category Tabs from GET /categories */}
        <div className="flex flex-wrap justify-center gap-3 mb-10">
          <button
            onClick={() => setActiveCategory("all")}
            className={`px-5 py-2.5 rounded-full text-xs font-bold transition-all ${
              activeCategory === "all"
                ? "bg-slate-900 text-white shadow-md"
                : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
            }`}
          >
            All Categories ({services.length})
          </button>
          {categories.map((cat) => {
            const Icon = ICON_MAP[cat.iconName] || Sparkles;
            const isActive = activeCategory === cat.slug;
            return (
              <button
                key={cat._id}
                onClick={() => setActiveCategory(cat.slug)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold transition-all ${
                  isActive
                    ? "bg-brand-600 text-white shadow-md shadow-brand-200"
                    : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
                }`}
              >
                <Icon className="w-4 h-4" />
                {cat.name} ({cat.defaultDiscountPercent}% Off)
              </button>
            );
          })}
        </div>

        {/* Rich Service Cards Grid */}
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredServices.map((service) => {
            const discount = service.discountPercent || 20;
            const finalPrice = Math.round(service.basePrice - (service.basePrice * discount) / 100);

            return (
              <Card
                key={service._id}
                className="flex flex-col justify-between overflow-hidden p-0 border-slate-200/80 bg-white"
              >
                {/* Banner Image */}
                <div className="relative h-48 w-full overflow-hidden bg-slate-900 group">
                  <img
                    src={service.imageUrl}
                    alt={service.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge variant="success">{service.category.toUpperCase()}</Badge>
                  </div>
                  <div className="absolute top-3 right-3 bg-emerald-500 text-white text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow">
                    {discount}% OFF
                  </div>
                </div>

                {/* Card Content */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-1 text-xs font-bold text-amber-500">
                        <Star className="w-4 h-4 fill-amber-400" />
                        <span>{service.rating || 4.9}</span>
                        <span className="text-slate-400 font-normal">({service.reviewCount || 120} reviews)</span>
                      </div>
                    </div>

                    <h4 className="text-lg font-bold text-slate-900 leading-snug">
                      {service.name}
                    </h4>

                    <p className="text-xs text-slate-500 mt-2 line-clamp-2 leading-relaxed">
                      {service.description}
                    </p>
                  </div>

                  {/* Pricing Footer with Dedicated Page Redirect */}
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-400 line-through mr-1.5">
                        ₹{service.basePrice}
                      </span>
                      <span className="text-2xl font-black text-slate-900">
                        ₹{finalPrice}
                      </span>
                    </div>

                    <Link href={`/services/${service._id}`}>
                      <Button size="sm" variant="primary">
                        <Eye className="w-4 h-4" /> View Details
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      {/* 🔄 Interactive "How It Works" Section */}
      <section id="how-it-works" className="py-16 bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <Badge variant="info">Interactive Preview</Badge>
            <h2 className="text-3xl font-extrabold text-white mt-2">
              How ServiceON Works
            </h2>
            <p className="text-xs text-slate-400 mt-1">Click a step below to inspect how your booking moves through the system</p>
          </div>

          <div className="grid md:grid-cols-4 gap-4 mb-8">
            {HOW_IT_WORKS_STEPS.map((step, idx) => (
              <button
                key={idx}
                onClick={() => setActiveStep(idx)}
                className={`p-5 rounded-2xl text-left transition-all border ${
                  activeStep === idx
                    ? "bg-brand-600 border-brand-400 text-white shadow-xl shadow-brand-500/30 scale-105"
                    : "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <div className="font-extrabold text-sm mb-1">{step.title}</div>
                <div className="text-xs opacity-90">{step.desc}</div>
              </button>
            ))}
          </div>

          <div className="p-6 rounded-3xl bg-slate-800 border border-slate-700 max-w-2xl mx-auto text-center space-y-2">
            <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">Step Preview</span>
            <h4 className="text-lg font-bold text-white">{HOW_IT_WORKS_STEPS[activeStep].title}</h4>
            <p className="text-xs text-slate-300">{HOW_IT_WORKS_STEPS[activeStep].preview}</p>
          </div>
        </div>
      </section>

      <AIAgentWidget />
      <Footer />
    </div>
  );
}
