"use client";

import { useState } from "react";
import { MapPin, Navigation, CheckCircle } from "lucide-react";
import { Button } from "./Button";

export function LocationPicker({ value, onChange }) {
  const [locating, setLocating] = useState(false);
  const [geoDetected, setGeoDetected] = useState(false);

  const detectLocation = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        onChange({
          ...value,
          lat: latitude,
          lng: longitude,
          city: value.city || "Chandigarh",
          text: value.text || `Sector 17, Chandigarh (Lat: ${latitude.toFixed(4)}, Lng: ${longitude.toFixed(4)})`,
        });
        setGeoDetected(true);
        setLocating(false);
      },
      (error) => {
        alert(`Location detection error: ${error.message}. Defaulting to Chandigarh sector center.`);
        setLocating(false);
      }
    );
  };

  return (
    <div className="space-y-4">
      {/* Detect Location Button */}
      <div className="flex items-center justify-between p-3 rounded-2xl bg-brand-50/60 border border-brand-200">
        <div className="flex items-center gap-2.5 text-xs text-brand-900 font-semibold">
          <MapPin className="w-4 h-4 text-brand-600 shrink-0" />
          <span>
            {geoDetected
              ? `GPS Pins: ${value.lat?.toFixed(4)}, ${value.lng?.toFixed(4)}`
              : "Auto-detect location for staff 30km radius check"}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          variant={geoDetected ? "emerald" : "outline"}
          onClick={detectLocation}
          disabled={locating}
        >
          {geoDetected ? (
            <>
              <CheckCircle className="w-3.5 h-3.5" /> Detected
            </>
          ) : (
            <>
              <Navigation className="w-3.5 h-3.5" /> {locating ? "Locating..." : "GPS Detect"}
            </>
          )}
        </Button>
      </div>

      {/* Address Form Inputs */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="col-span-2 sm:col-span-1">
          <label className="block font-bold text-slate-700 uppercase mb-1">House / Flat No.</label>
          <input
            type="text"
            required
            value={value.houseNo || ""}
            onChange={(e) => onChange({ ...value, houseNo: e.target.value })}
            placeholder="House 45-B"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="col-span-2 sm:col-span-1">
          <label className="block font-bold text-slate-700 uppercase mb-1">Street / Sector</label>
          <input
            type="text"
            required
            value={value.street || ""}
            onChange={(e) => onChange({ ...value, street: e.target.value })}
            placeholder="Sector 17-C"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 uppercase mb-1">City / Region</label>
          <input
            type="text"
            value={value.city || "Chandigarh"}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div>
          <label className="block font-bold text-slate-700 uppercase mb-1">Pincode</label>
          <input
            type="text"
            value={value.pincode || "160017"}
            onChange={(e) => onChange({ ...value, pincode: e.target.value })}
            className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-brand-500"
          />
        </div>

        <div className="col-span-2">
          <label className="block font-bold text-slate-700 uppercase mb-1">Landmark (Optional)</label>
          <input
            type="text"
            value={value.landmark || ""}
            onChange={(e) => onChange({ ...value, landmark: e.target.value })}
            placeholder="Near Neelam Cinema / Bus Stand"
            className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-brand-500"
          />
        </div>
      </div>
    </div>
  );
}
