
import { useCallback, useEffect, useRef, useState } from "react";
import { getAllFood, searchFood } from "../services/foodService";

function FoodList({ cart, setCart }) {
  const [foods, setFoods] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [toastMessage, setToastMessage] = useState("");

  const toastTimer = useRef(null);

  // Show cart notification
  const showToast = (foodName) => {
    setToastMessage(`${foodName} added to cart!`);

    if (toastTimer.current) {
      clearTimeout(toastTimer.current);
    }

    toastTimer.current = setTimeout(() => {
      setToastMessage("");
      toastTimer.current = null;
    }, 2000);
  };

  // Clear timer when component unmounts
  useEffect(() => {
    return () => {
      if (toastTimer.current) {
        clearTimeout(toastTimer.current);
      }
    };
  }, []);

  // Add food to cart
  const addToCart = (food) => {
    setCart((previousCart) => {
      const existingItem = previousCart.find(
        (item) => item.id === food.id
      );

      if (existingItem) {
        return previousCart.map((item) =>
          item.id === food.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previousCart, { ...food, quantity: 1 }];
    });

    showToast(food.name);
  };

  // Load all food items
  const handleLoadFoods = useCallback(async () => {
    try {
      setLoading(true);
      setMessage("");

      const data = await getAllFood();

      console.log("Food API response:", data);

      setFoods(Array.isArray(data) ? data : data.data || []);
    } catch (error) {
      console.error("Food loading error:", error);
      setMessage("Unable to load food items.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Search food items
  const handleSearch = async () => {
    if (!searchTerm.trim()) {
      await handleLoadFoods();
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const data = await searchFood(searchTerm.trim());

      console.log("Search API response:", data);

      setFoods(Array.isArray(data) ? data : data.data || []);
    } catch (error) {
      console.error("Search error:", error);
      setMessage("Unable to search food items.");
    } finally {
      setLoading(false);
    }
  };

  // Load menu automatically for every visitor
  useEffect(() => {
    handleLoadFoods();
  }, [handleLoadFoods]);

  return (
    <div className="food-menu-container">

      {/* Cart Notification */}
      {toastMessage && (
        <div className="toast-message">
          <span className="toast-check">✓</span>
          {toastMessage}
        </div>
      )}

      {/* Food Search */}
      <div className="food-search">
        <input
          type="text"
          placeholder="Search food... (e.g. Pizza)"
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              handleSearch();
            }
          }}
        />

        <button onClick={handleSearch} disabled={loading}>
          Search
        </button>

        <button
          onClick={() => {
            setSearchTerm("");
            handleLoadFoods();
          }}
          disabled={loading}
        >
          Show All
        </button>
      </div>

      {/* Loading */}
      {loading && <p>Loading food items...</p>}

      {/* Error */}
      {!loading && message && (
        <p className="food-error">{message}</p>
      )}

      {/* Empty Menu */}
      {!loading && foods.length === 0 && !message && (
        <p>No food items available.</p>
      )}

      {/* Food Cards */}
      {!loading && foods.length > 0 && (
        <div className="food-grid">

          {foods.map((food) => (
            <div className="food-card" key={food.id}>

              <div className="food-card-image">
                <img
                  src={
                    {
                      "Paneer Tikka Masala": "/images/paneer-tikka.png",
                      "Butter Chicken": "/images/butter-chicken.png",
                      "Paneer Biryani": "/images/paneer-biryani.png",
                      "White Sauce Pasta": "/images/white-sauce-pasta.png",
                    }[food.name] || "/images/default-food.jpg"
                  }
                  alt={food.name}
                  loading="lazy"
                />
              </div>

              <div className="food-card-content">
                <h3>{food.name}</h3>

                <p>{food.category}</p>

                <h4>₹{food.price}</h4>

                <button
                  className="add-cart-button"
                  onClick={() => addToCart(food)}
                >
                  Add to Cart
                </button>
              </div>

            </div>
          ))}

        </div>
      )}

    </div>
  );
}

export default FoodList;
