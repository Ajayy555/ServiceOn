import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  services: [],
  bookings: [],
  unassignedCount: 0,
  selectedService: null,
  loading: false,
};

const bookingSlice = createSlice({
  name: "booking",
  initialState,
  reducers: {
    setServices: (state, action) => {
      state.services = action.payload;
    },
    setBookings: (state, action) => {
      state.bookings = action.payload;
    },
    setUnassignedCount: (state, action) => {
      state.unassignedCount = action.payload;
    },
    setSelectedService: (state, action) => {
      state.selectedService = action.payload;
    },
    updateSingleBookingStatus: (state, action) => {
      const { bookingId, jobStatus } = action.payload;
      const index = state.bookings.findIndex((b) => b._id === bookingId);
      if (index !== -1) {
        state.bookings[index].jobStatus = jobStatus;
      }
    },
    setBookingLoading: (state, action) => {
      state.loading = action.payload;
    },
  },
});

export const {
  setServices,
  setBookings,
  setUnassignedCount,
  setSelectedService,
  updateSingleBookingStatus,
  setBookingLoading,
} = bookingSlice.actions;

export default bookingSlice.reducer;
