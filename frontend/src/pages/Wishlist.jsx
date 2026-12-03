
import { useEffect, useState } from "react";
import {
  getWishlist,
  removeFromWishlist,
} from "../services/wishlistService";
import { getAllFood } from "../services/foodService";
import { useNavigate } from "react-router-dom";

function Wishlist({ cart, setCart, isLoggedIn }) {
  const [wishlistFoods, setWishlistFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  // Food images (same paths as FoodList.jsx)
  const foodImages = {
    "Paneer Tikka Masala": "/images/paneer-tikka.png",
    "Butter Chicken": "/images/butter-chicken.png",
    "Paneer Biryani": "/images/paneer-biryani.png",
    "White Sauce Pasta": "/images/white-sauce-pasta.png",
    "Paneer Butter Masala": "/images/paneer-butter-masala.png",
    "Chicken Biryani": "/images/chicken-biryani.png",
    "Veg Biryani": "/images/veg-biryani.png",
    "Dal Makhani": "/images/dal-makhani.png",
    "Paneer Tikka": "/images/paneer-tikka.png",
    "Margherita Pizza": "/images/margherita-pizza.png",
    "Farmhouse Pizza": "/images/farmhouse-pizza.png",
    "Alfredo Pasta": "/images/alfredo-pasta.png",
    "Arrabbiata Pasta": "/images/arrabbiata-pasta.png",
    "Garlic Bread": "/images/garlic-bread.png",
    "Classic Veg Burger": "/images/classic-veg-burger.png",
    "Cheese Burger": "/images/cheese-burger.png",
    "French Fries": "/images/french-fries.png",
    "Peri Peri Fries": "/images/peri-peri-fries.png",
    "Veg Sandwich": "/images/veg-sandwich.png",
  };

  // Load wishlist
  const loadWishlist = async () => {
    try {
      setLoading(true);

      const [wishlistData, foodData] = await Promise.all([
        getWishlist(),
        getAllFood(),
      ]);

      const allFoods = Array.isArray(foodData)
        ? foodData
        : foodData.data || [];

      const savedIds = wishlistData.foodIds || [];

      setWishlistFoods(
        allFoods.filter((food) => savedIds.includes(food.id))
      );
    } catch (error) {
      console.error("Wishlist loading error:", error);
      setMessage("Unable to load your wishlist.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isLoggedIn) {
      loadWishlist();
    } else {
      setLoading(false);
    }
  }, [isLoggedIn]);

  // Remove from wishlist
  const handleRemove = async (foodId) => {
    try {
      const data = await removeFromWishlist(foodId);
      const remainingIds = data.foodIds || [];

      setWishlistFoods((previous) =>
        previous.filter((food) => remainingIds.includes(food.id))
      );
    } catch (error) {
      console.error("Remove wishlist error:", error);
      setMessage("Unable to remove this item.");
    }
  };

  // Add to cart and redirect
  const handleAddToCart = (food) => {
    setCart((previous) => {
      const existing = previous.find(
        (item) => item.id === food.id
      );

      if (existing) {
        return previous.map((item) =>
          item.id === food.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previous, { ...food, quantity: 1 }];
    });

    navigate("/cart");
  };

  if (!isLoggedIn) {
    return (
      <div className="wishlist-page">
        <h2>Please log in to view your wishlist.</h2>
      </div>
    );
  }

  return (
    <div className="wishlist-page">
      <h2>My Wishlist ♥</h2>
      <p>Your favorite dishes, all in one place.</p>

      {loading && <p>Loading wishlist...</p>}

      {!loading && message && <p>{message}</p>}

      {!loading && !message && wishlistFoods.length === 0 && (
        <div className="empty-wishlist">
          <h3>Your wishlist is empty ♡</h3>
          <p>Add your favorite dishes from the Menu.</p>
        </div>
      )}

      {!loading && wishlistFoods.length > 0 && (
        <div className="wishlist-grid">
          {wishlistFoods.map((food) => (
            <div className="wishlist-card" key={food.id}>

              {/* Food Image */}
              <div className="wishlist-card-image">
                <img
                  src={
                    foodImages[food.name] ||
                    "/images/paneer-butter-masala.png"
                  }
                  alt={food.name}
                  loading="lazy"
                />
              </div>

              <div className="wishlist-card-info">
                <h3>{food.name}</h3>
                <p>{food.category}</p>
                <h4>₹{food.price}</h4>
              </div>

              <div className="wishlist-card-actions">
                <button
                  type="button"
                  onClick={() => handleAddToCart(food)}
                >
                  Add to Cart
                </button>

                <button
                  type="button"
                  onClick={() => handleRemove(food.id)}
                >
                  ♥ Remove
                </button>
              </div>

            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default Wishlist;
