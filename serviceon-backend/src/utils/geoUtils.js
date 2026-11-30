/**
 * geoUtils.js — Geographic distance calculations
 *
 * Why Haversine instead of MongoDB $geoNear for now?
 * $geoNear requires an aggregation pipeline and the staff + booking
 * are logically in the same DB — but Haversine in JS is simpler to
 * understand and debug in v1. Phase 4+ can upgrade to $geoNear if
 * the staff pool grows large enough to need DB-level spatial indexing.
 *
 * Haversine formula: calculates the shortest distance between two points
 * on a sphere (Earth) given their lat/lng coordinates.
 * Result is accurate to within ~0.3% for distances under 500km.
 */

const EARTH_RADIUS_KM = 6371; // Earth's mean radius in kilometers

/**
 * degreesToRadians — converts degrees to radians (required for Math.sin/cos)
 */
const degreesToRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * getDistanceKm — calculates straight-line distance between two lat/lng points
 *
 * @param {number} lat1 - Latitude of point 1
 * @param {number} lng1 - Longitude of point 1
 * @param {number} lat2 - Latitude of point 2
 * @param {number} lng2 - Longitude of point 2
 * @returns {number} Distance in kilometers (rounded to 2 decimal places)
 *
 * Example:
 *   getDistanceKm(30.7333, 76.7794, 30.7046, 76.7179)
 *   → ~7.5 km  (Chandigarh Sector 17 → Mohali Phase 3)
 */
const getDistanceKm = (lat1, lng1, lat2, lng2) => {
  const dLat = degreesToRadians(lat2 - lat1);
  const dLng = degreesToRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(degreesToRadians(lat1)) *
      Math.cos(degreesToRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  // c = angular distance in radians
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(EARTH_RADIUS_KM * c * 100) / 100; // 2 decimal places
};

/**
 * isWithinRadius — checks if a point is within a given km radius
 *
 * @param {number} lat1 - Reference point latitude (e.g. booking address)
 * @param {number} lng1 - Reference point longitude
 * @param {number} lat2 - Target point latitude (e.g. staff location)
 * @param {number} lng2 - Target point longitude
 * @param {number} radiusKm - Max allowed distance in km (default: 30)
 * @returns {boolean}
 */
const isWithinRadius = (lat1, lng1, lat2, lng2, radiusKm = 30) => {
  return getDistanceKm(lat1, lng1, lat2, lng2) <= radiusKm;
};

module.exports = { getDistanceKm, isWithinRadius };
