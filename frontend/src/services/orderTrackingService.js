import api from "./api";

// Get tracking details for an order
export const trackOrder = async (orderId) => {
  const response = await api.get(`/orders/${orderId}/track`);
  return response.data;
};