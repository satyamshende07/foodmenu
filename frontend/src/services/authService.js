
import api from "./api";

// LOGIN
export const loginUser = async (username, password) => {
  const response = await api.post("/auth/login", {
    username,
    password
  });
  return response.data;
};

// REGISTER
export const registerUser = async (username, email, password) => {
  const response = await api.post("/auth/register", {
    username,
    email,
    password
  });
  return response.data;
};

// GET USER PROFILE
export const getUserProfile = async () => {
  const response = await api.get("/auth/profile");
  return response.data;
};

// UPDATE USERNAME
export const updateUsername = async (username) => {
  const response = await api.put("/auth/update-username", {
    username
  });
  return response.data;
};

// FORGOT PASSWORD - SEND OTP USING USERNAME
export const forgotPassword = async (username) => {
  const response = await api.post("/auth/forgot-password", {
    username
  });
  return response.data;
};

// VERIFY OTP
export const verifyResetOtp = async (username, otp) => {
  const response = await api.post("/auth/verify-reset-otp", {
    username,
    otp
  });
  return response.data;
};

// RESET PASSWORD
export const resetPassword = async (
  resetToken,
  newPassword,
  confirmPassword
) => {
  const response = await api.post("/auth/reset-password", {
    resetToken,
    newPassword,
    confirmPassword
  });
  return response.data;
};
