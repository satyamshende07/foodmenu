
import api from "./api";

// Get all reviews for a food item
export const getReviewsByFoodId = async (foodId) => {
  const response = await api.get(`/reviews/food/${foodId}`);
  return response.data;
};

// Get average rating for a food item
export const getAverageRating = async (foodId) => {
  const response = await api.get(`/reviews/food/${foodId}/average`);
  return response.data;
};

// Submit a food review
export const addReview = async (reviewData) => {
  const response = await api.post("/reviews", reviewData);
  return response.data;
};

// Get reviews submitted by the logged-in customer
export const getMyReviews = async () => {
  const response = await api.get("/reviews/my-reviews");
  return response.data;
};
