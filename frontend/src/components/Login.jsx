
import { useState, useEffect } from "react";

import {
  loginUser,
  forgotPassword,
  verifyResetOtp,
  resetPassword
} from "../services/authService";

function Login({ onLoginSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [mode, setMode] = useState("login");
  const [step, setStep] = useState(1);

  const [otp, setOtp] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // OTP resend countdown
  const [resendTimer, setResendTimer] = useState(0);

  // COUNTDOWN EFFECT
  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setTimeout(() => {
      setResendTimer((previous) => previous - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendTimer]);

  // LOGIN
  const handleLogin = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const data = await loginUser(username, password);

      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.role.toUpperCase());

      setMessage("Login successful!");
      onLoginSuccess();

    } catch (error) {
      console.error(
        "Login error:",
        error.response?.data || error.message
      );

      setError(
        error.response?.data?.message ||
        error.response?.data ||
        `Login failed: ${error.response?.status || error.message}`
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 1: SEND OR RESEND OTP
  const handleForgotPassword = async () => {
    if (!username.trim()) {
      setError("Please enter your username first.");
      return;
    }

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await forgotPassword(username.trim());

      setMessage(
        typeof response === "string"
          ? response
          : response.message ||
            "If an account exists with this username, a verification code has been sent."
      );

      setStep(2);
      setOtp("");

      // Start 60-second countdown
      setResendTimer(60);

    } catch (error) {
      console.error(
        "Forgot password error:",
        error.response?.data || error.message
      );

      setError(
        error.response?.data?.message ||
        error.response?.data ||
        "Unable to process your request. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 2: VERIFY OTP
  const handleVerifyOtp = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await verifyResetOtp(
        username.trim(),
        otp
      );

      const token =
        typeof response === "string"
          ? response
          : response.resetToken;

      if (!token) {
        throw new Error("Reset token was not received.");
      }

      setResetToken(token);
      setStep(3);
      setMessage("OTP verified successfully!");

    } catch (error) {
      console.error(
        "OTP verification error:",
        error.response?.data || error.message
      );

      setError(
        error.response?.data?.message ||
        error.response?.data ||
        error.message ||
        "Invalid or expired OTP."
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 3: RESET PASSWORD
  const handleResetPassword = async (event) => {
    event.preventDefault();

    setMessage("");
    setError("");

    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (newPassword.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    setLoading(true);

    try {
      const response = await resetPassword(
        resetToken,
        newPassword,
        confirmPassword
      );

      setMessage(
        typeof response === "string"
          ? response
          : response.message || "Password reset successfully!"
      );

      setPassword("");
      setOtp("");
      setNewPassword("");
      setConfirmPassword("");
      setResetToken("");
      setResendTimer(0);

      setTimeout(() => {
        setMode("login");
        setStep(1);
        setUsername("");
        setMessage("");
        setError("");
      }, 2000);

    } catch (error) {
      console.error(
        "Password reset error:",
        error.response?.data || error.message
      );

      setError(
        error.response?.data?.message ||
        error.response?.data ||
        "Unable to reset password. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // BACK TO LOGIN
  const goToLogin = () => {
    setMode("login");
    setStep(1);

    setMessage("");
    setError("");

    setOtp("");
    setResetToken("");
    setNewPassword("");
    setConfirmPassword("");
    setResendTimer(0);
  };

  return (
    <div className="login-container">

      {/* LOGIN SCREEN */}
      {mode === "login" && (
        <>
          <h2>Login</h2>

          <form onSubmit={handleLogin}>

            <input
              type="text"
              placeholder="Enter username"
              value={username}
              onChange={(event) =>
                setUsername(event.target.value)
              }
              required
            />

            <input
              type="password"
              placeholder="Enter password"
              value={password}
              onChange={(event) =>
                setPassword(event.target.value)
              }
              required
            />

            <button type="submit" disabled={loading}>
              {loading ? "Logging in..." : "Login"}
            </button>

          </form>

          <button
            type="button"
            className="forgot-password-link"
            disabled={loading}
            onClick={() => {
              setMode("forgot");
              setStep(1);
              setMessage("");
              setError("");
              handleForgotPassword();
            }}
          >
            Forgot Password?
          </button>
        </>
      )}

      {/* FORGOT PASSWORD SCREEN */}
      {mode === "forgot" && (
        <>
          <h2>Reset Your Password</h2>

          <div className="reset-steps">
            <span className={step >= 1 ? "active" : ""}>
              1. Username
            </span>

            <span className={step >= 2 ? "active" : ""}>
              2. OTP
            </span>

            <span className={step >= 3 ? "active" : ""}>
              3. Password
            </span>
          </div>

          {/* STEP 1 */}
          {step === 1 && (
            <div>
              <p>
                Sending a verification code to the registered
                email associated with your username.
              </p>

              {loading && <p>Sending OTP...</p>}
            </div>
          )}

          {/* STEP 2 */}
          {step === 2 && (
            <form onSubmit={handleVerifyOtp}>

              <p>
                Enter the six-digit verification code sent to
                your registered email address.
              </p>

              <p>
                Username: <strong>{username}</strong>
              </p>

              <input
                type="text"
                placeholder="Enter 6-digit OTP"
                value={otp}
                onChange={(event) =>
                  setOtp(
                    event.target.value
                      .replace(/\D/g, "")
                      .slice(0, 6)
                  )
                }
                maxLength={6}
                inputMode="numeric"
                required
              />

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
              >
                {loading ? "Verifying..." : "Verify OTP"}
              </button>

              {/* RESEND OTP */}
              <button
                type="button"
                className="forgot-password-link"
                disabled={loading || resendTimer > 0}
                onClick={handleForgotPassword}
              >
                {resendTimer > 0
                  ? `Resend OTP in ${resendTimer}s`
                  : loading
                    ? "Sending..."
                    : "Resend OTP"}
              </button>

            </form>
          )}

          {/* STEP 3 */}
          {step === 3 && (
            <form onSubmit={handleResetPassword}>

              <p>Create your new password.</p>

              <input
                type="password"
                placeholder="Enter new password"
                value={newPassword}
                onChange={(event) =>
                  setNewPassword(event.target.value)
                }
                minLength={8}
                required
              />

              <input
                type="password"
                placeholder="Confirm new password"
                value={confirmPassword}
                onChange={(event) =>
                  setConfirmPassword(event.target.value)
                }
                minLength={8}
                required
              />

              <button type="submit" disabled={loading}>
                {loading ? "Updating..." : "Reset Password"}
              </button>

            </form>
          )}

          <button
            type="button"
            className="forgot-password-link"
            onClick={goToLogin}
          >
            Back to Login
          </button>
        </>
      )}

      {/* SUCCESS MESSAGE */}
      {message && (
        <p className="success-message">
          {message}
        </p>
      )}

      {/* ERROR MESSAGE */}
      {error && (
        <p className="error-message">
          {String(error)}
        </p>
      )}

    </div>
  );
}

export default Login;
