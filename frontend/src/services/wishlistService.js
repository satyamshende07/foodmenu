import api from "./api";

// Get logged-in user's wishlist
export const getWishlist = async () => {
  const response = await api.get("/wishlist");
  return response.data;
};

// Add food to wishlist
export const addToWishlist = async (foodId) => {
  const response = await api.post(`/wishlist/${foodId}`);
  return response.data;
};

// Remove food from wishlist
export const removeFromWishlist = async (foodId) => {
  const response = await api.delete(`/wishlist/${foodId}`);
  return response.data;
};