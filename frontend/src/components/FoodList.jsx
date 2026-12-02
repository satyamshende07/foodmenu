
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { getAllFood } from "../services/foodService";

function FoodList({ cart, setCart, limit }) {
  const [foods, setFoods] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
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

  // Load menu automatically
  useEffect(() => {
    handleLoadFoods();
  }, [handleLoadFoods]);

  // Get unique categories
  const categories = useMemo(() => {
    const uniqueCategories = [
      ...new Set(
        foods
          .map((food) => food.category?.trim())
          .filter(Boolean)
      ),
    ];

    return ["All", ...uniqueCategories];
  }, [foods]);

  // Apply search and category filters
  const filteredFoods = useMemo(() => {
    return foods.filter((food) => {
      const matchesSearch = food.name
        ?.toLowerCase()
        .includes(searchTerm.trim().toLowerCase());

      const matchesCategory =
        selectedCategory === "All" ||
        food.category?.toLowerCase() ===
          selectedCategory.toLowerCase();

      return matchesSearch && matchesCategory;
    });
  }, [foods, searchTerm, selectedCategory]);

  // Limit dishes when displayed on Home page
  const displayedFoods = limit
    ? filteredFoods.slice(0, limit)
    : filteredFoods;

  // Food image mapping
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

  return (
    <div className="food-menu-container">

      {/* Cart Notification */}
      {toastMessage && (
        <div className="toast-message">
          <span className="toast-check">✓</span>
          {toastMessage}
        </div>
      )}

      {/* Search and Category Filters - Menu Page Only */}
      {!limit && (
        <>
          {/* Search Bar */}
          <div className="food-search">
            <input
              type="text"
              placeholder="Search food... (e.g. Pizza)"
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
            />

            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                type="button"
              >
                Clear
              </button>
            )}
          </div>

          {/* Category Filters */}
          {!loading && !message && foods.length > 0 && (
            <div className="food-category-filters">
              {categories.map((category) => (
                <button
                  key={category}
                  className={
                    selectedCategory === category
                      ? "category-button active"
                      : "category-button"
                  }
                  onClick={() =>
                    setSelectedCategory(category)
                  }
                  type="button"
                >
                  {category}
                </button>
              ))}
            </div>
          )}
        </>
      )}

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

      {/* No Search Results - Menu Page */}
      {!limit &&
        !loading &&
        foods.length > 0 &&
        filteredFoods.length === 0 && (
          <p className="food-no-results">
            No food items found. Try another search or category.
          </p>
        )}

      {/* Food Cards */}
      {!loading && displayedFoods.length > 0 && (
        <div className="food-grid">
          {displayedFoods.map((food) => (
            <div className="food-card" key={food.id}>

              <div className="food-card-image">
                <img
                  src={
                    foodImages[food.name] ||
                    "/images/paneer-butter-masala.png"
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
