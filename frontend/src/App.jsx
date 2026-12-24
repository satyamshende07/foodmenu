
import "./App.css";

import { useEffect, useRef, useState } from "react";
import { Routes, Route, useNavigate, Link, useLocation } from "react-router-dom";

import Cart from "./components/Cart";
import Checkout from "./components/Checkout";
import Login from "./components/Login";
import SupportChat from "./components/SupportChat";

import Home from "./pages/Home";
import Menu from "./pages/Menu";
import About from "./pages/About";
import Contact from "./pages/Contact";
import AdminDashboard from "./pages/AdminDashboard";
import MyProfile from "./pages/MyProfile";
import MyReservations from "./pages/MyReservations";
import Wishlist from "./pages/Wishlist";
import MyAddresses from "./pages/MyAddresses";
import CraveTogether from "./pages/CraveTogether";
import DeliveryPartnerDashboard from "./pages/DeliveryPartnerDashboard";
import FeedbackPage from "./pages/FeedbackPage";
import SupportAgentDashboard from "./pages/SupportAgentDashboard";

function App() {

    const navigate = useNavigate();
    const location = useLocation();

    const isAdminPage = location.pathname === "/admin";

    const [isLoggedIn, setIsLoggedIn] = useState(
        Boolean(localStorage.getItem("token"))
    );

    const [userRole, setUserRole] = useState(
        localStorage.getItem("role")
    );

    const [cart, setCart] = useState([]);
    const [showRegister, setShowRegister] = useState(false);
    const [showProfileMenu, setShowProfileMenu] = useState(false);
    const profileMenuRef = useRef(null);

    // Close the profile dropdown when clicking or tapping anywhere outside it.
    useEffect(() => {
        if (!showProfileMenu) return;

        const handleOutsideClick = (event) => {
            if (
                profileMenuRef.current &&
                !profileMenuRef.current.contains(event.target)
            ) {
                setShowProfileMenu(false);
            }
        };

        const handleEscape = (event) => {
            if (event.key === "Escape") {
                setShowProfileMenu(false);
            }
        };

        document.addEventListener("pointerdown", handleOutsideClick);
        document.addEventListener("keydown", handleEscape);

        return () => {
            document.removeEventListener("pointerdown", handleOutsideClick);
            document.removeEventListener("keydown", handleEscape);
        };
    }, [showProfileMenu]);

    const [orders, setOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(true);

    // Logout
    const handleLogout = () => {

        localStorage.removeItem("token");
        localStorage.removeItem("role");

        setIsLoggedIn(false);
        setUserRole(null);
        setCart([]);
        setShowProfileMenu(false);

        navigate("/");
    };

    // Increase food quantity
    const increaseQuantity = (foodId) => {

        setCart((previousCart) =>
            previousCart.map((item) =>
                item.id === foodId
                    ? { ...item, quantity: item.quantity + 1 }
                    : item
            )
        );
    };

    // Decrease food quantity
    const decreaseQuantity = (foodId) => {

        setCart((previousCart) =>
            previousCart
                .map((item) =>
                    item.id === foodId
                        ? { ...item, quantity: item.quantity - 1 }
                        : item
                )
                .filter((item) => item.quantity > 0)
        );
    };

    // Remove food from cart
    const removeFromCart = (foodId) => {

        setCart((previousCart) =>
            previousCart.filter((item) => item.id !== foodId)
        );
    };

    return (

        <div className="app">

            {!isAdminPage && (
                <>
                    {/* Navigation */}
                    <header className="navbar">

                        <h1 className="logo">
                            Crave <span>&</span> Co.
                        </h1>

                        <nav>

                            <Link to="/">Home</Link>

                            <Link to="/menu">Menu</Link>

                            {isLoggedIn && userRole === "USER" && (
                                <Link to="/wishlist">Wishlist ♥</Link>
                            )}

                            <Link to="/about">About Us</Link>

                            <Link to="/contact">Contact</Link>

                            <Link to="/my-reservations">
                                My Reservations
                            </Link>

                            {isLoggedIn && userRole === "USER" && (
                                <Link to="/crave-together">
                                    CraveTogether
                                </Link>
                            )}

                        </nav>

                        <div className="nav-actions">

                            {/* Cart */}
                            <button
                                className="cart-button"
                                onClick={() => navigate("/cart")}
                            >
                                🛒 <span>{cart.length}</span>
                            </button>

                            {/* Profile */}
                            {isLoggedIn ? (

                                <div className="profile-menu-container" ref={profileMenuRef}>

                                    <button
                                        className="profile-button"
                                        onClick={() => {
                                            setUserRole(
                                                localStorage.getItem("role")
                                            );
                                            setShowProfileMenu((previous) => !previous);
                                        }}
                                    >
                                        👤 Profile ▾
                                    </button>

                                    {showProfileMenu && (

                                        <div className="profile-dropdown">

                                            <h3>My Account</h3>

                                            <p>
                                                Role: {userRole || "USER"}
                                            </p>

                                            <Link
                                                to="/profile"
                                                onClick={() =>
                                                    setShowProfileMenu(false)
                                                }
                                            >
                                                My Profile
                                            </Link>

                                            {userRole === "USER" && (

                                                <Link
                                                    to="/my-addresses"
                                                    onClick={() =>
                                                        setShowProfileMenu(false)
                                                    }
                                                >
                                                    My Addresses
                                                </Link>

                                            )}

                                            {userRole === "ADMIN" && (

                                                <Link
                                                    to="/admin"
                                                    onClick={() =>
                                                        setShowProfileMenu(false)
                                                    }
                                                >
                                                    Admin Dashboard
                                                </Link>

                                            )}

                                            {userRole === "DELIVERY_PARTNER" && (

                                                <Link
                                                    to="/delivery-partner"
                                                    onClick={() =>
                                                        setShowProfileMenu(false)
                                                    }
                                                >
                                                    Delivery Dashboard
                                                </Link>

                                            )}
                                            {userRole === "SUPPORT_AGENT" && (
  <Link
    to="/support-agent"
    onClick={() => setShowProfileMenu(false)}
  >
    Support Agent Dashboard
  </Link>
)}

                                            <button onClick={handleLogout}>
                                                Logout
                                            </button>

                                        </div>

                                    )}

                                </div>

                            ) : (

                                <a
                                    href="/#login"
                                    className="signup-button"
                                    onClick={() => setShowRegister(true)}
                                >
                                    Sign Up
                                </a>

                            )}

                        </div>

                    </header>
                </>
            )}

            {/* Page Routes */}
            <Routes>

                {/* Home Page */}
                <Route
                    path="/"
                    element={
                        <Home
                            isLoggedIn={isLoggedIn}
                            setIsLoggedIn={setIsLoggedIn}
                            setUserRole={setUserRole}
                            cart={cart}
                            setCart={setCart}
                            showRegister={showRegister}
                            setShowRegister={setShowRegister}
                        />
                    }
                />

                {/* Menu Page */}
                <Route
                    path="/menu"
                    element={
                        <Menu
                            isLoggedIn={isLoggedIn}
                            cart={cart}
                            setCart={setCart}
                        />
                    }
                />

                {/* About Page */}
                <Route
                    path="/about"
                    element={<About />}
                />

                {/* Contact Page */}
                <Route
                    path="/contact"
                    element={<Contact />}
                />

                {/* Cart Page */}
                <Route
                    path="/cart"
                    element={
                        <Cart
                            cart={cart}
                            showCart={true}
                            onClose={() => navigate("/")}
                            increaseQuantity={increaseQuantity}
                            decreaseQuantity={decreaseQuantity}
                            removeFromCart={removeFromCart}
                            onCheckout={() => navigate("/checkout")}
                        />
                    }
                />

                {/* Checkout Page */}
                <Route
                    path="/checkout"
                    element={
                        isLoggedIn ? (

                            <Checkout
                                cart={cart}
                                onBack={() => navigate("/cart")}
                                onOrderSuccess={() => setCart([])}
                            />

                        ) : (

                            <div className="login-required">

                                <h2>Login Required</h2>

                                <p>
                                    Please log in to continue with checkout.
                                </p>

                                <button onClick={() => navigate("/login")}>
                                    Go to Login
                                </button>

                            </div>

                        )
                    }
                />

                {/* Login Page */}
                <Route
                    path="/login"
                    element={
                        <Login
                            onLoginSuccess={() => {

                                setIsLoggedIn(true);

                                const role = localStorage.getItem("role");
                                setUserRole(role);

                                if (role === "ADMIN") {
    navigate("/admin");
} else if (role === "DELIVERY_PARTNER") {
    navigate("/delivery-partner");
} else if (role === "SUPPORT_AGENT") {
    navigate("/support-agent");
} else {
    navigate("/");
}

                            }}
                        />
                    }
                />

                {/* Admin Dashboard */}
                <Route
                    path="/admin"
                    element={<AdminDashboard />}
                />

                {/* Delivery Partner Dashboard */}
                <Route
                    path="/delivery-partner"
                    element={
                        isLoggedIn && userRole === "DELIVERY_PARTNER" ? (

                            <DeliveryPartnerDashboard />

                        ) : (

                            <div className="login-required">

                                <h2>Access Denied</h2>

                                <p>
                                    Please log in with a delivery partner account.
                                </p>

                                <button onClick={() => navigate("/login")}>
                                    Go to Login
                                </button>

                            </div>

                        )
                    }
                />

                {/* Profile */}
                <Route
                    path="/profile"
                    element={<MyProfile />}
                />

                {/* My Reservations */}
                <Route
                    path="/my-reservations"
                    element={<MyReservations />}
                />

                {/* My Addresses */}
                <Route
                    path="/my-addresses"
                    element={
                        isLoggedIn ? (
                            <MyAddresses />
                        ) : (
                            <Login />
                        )
                    }
                />

                {/* Wishlist */}
                <Route
                    path="/wishlist"
                    element={
                        <Wishlist
                            cart={cart}
                            setCart={setCart}
                            isLoggedIn={isLoggedIn}
                        />
                    }
                />

                {/* CraveTogether */}
                <Route
                    path="/crave-together"
                    element={
                        isLoggedIn && userRole === "USER" ? (

                            <CraveTogether />

                        ) : (

                            <div className="login-required">

                                <h2>Login Required</h2>

                                <p>
                                    Please log in with a customer account
                                    to use CraveTogether.
                                </p>

                                <button onClick={() => navigate("/login")}>
                                    Go to Login
                                </button>

                            </div>

                        )
                    }
                />

                {/* Customer Feedback Page */}
                <Route
                    path="/feedback"
                    element={<FeedbackPage />}
                />

                <Route
  path="/support-agent"
  element={
    isLoggedIn && userRole === "SUPPORT_AGENT" ? (
      <SupportAgentDashboard />
    ) : (
      <div className="login-required">
        <h2>Access Denied</h2>
        <p>Please log in with a support agent account.</p>
        <button onClick={() => navigate("/login")}>
          Go to Login
        </button>
      </div>
    )
  }
/>

            </Routes>

            {/* Customer Support Chat - MUST remain outside Routes */}
            {isLoggedIn && userRole === "USER" && (
                <SupportChat />
            )}

        </div>
    );
}

export default App;
