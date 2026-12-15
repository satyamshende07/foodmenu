
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  getWishlist,
  addToWishlist,
  removeFromWishlist,
} from "../services/wishlistService";

import { getAllFood } from "../services/foodService";

import {
  getReviewsByFoodId,
  addReview,
} from "../services/reviewService";

function FoodList({ cart, setCart, limit }) {

  const [foods, setFoods] = useState([]);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [toastMessage, setToastMessage] = useState("");

  // Food Details Modal
  const [selectedFood, setSelectedFood] = useState(null);
  const [detailQuantity, setDetailQuantity] = useState(1);

  // Veg Only Toggle
  const [vegOnly, setVegOnly] = useState(false);

  // Price Sorting and Filtering
  const [priceSort, setPriceSort] = useState("default");
  const [priceFilter, setPriceFilter] = useState("all");
  const [customMinPrice, setCustomMinPrice] = useState("");
  const [customMaxPrice, setCustomMaxPrice] = useState("");

  // Reviews
  const [reviews, setReviews] = useState([]);
  const [foodRatings, setFoodRatings] = useState({});
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewMessage, setReviewMessage] = useState("");

  const toastTimer = useRef(null);

  // Wishlist
  const [wishlistFoodIds, setWishlistFoodIds] = useState([]);
  const [wishlistLoading, setWishlistLoading] = useState(false);

  // Food images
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
    "Masala Dosa": "/images/masala-dosa.png",
  };

  // Food descriptions
  const foodDescriptions = {
    "Paneer Butter Masala":
      "Soft paneer cubes cooked in a rich, creamy tomato gravy with aromatic Indian spices.",
    "Chicken Biryani":
      "Fragrant basmati rice layered with flavorful chicken and traditional biryani spices.",
    "Veg Biryani":
      "A delicious combination of basmati rice, fresh vegetables and aromatic spices.",
    "Dal Makhani":
      "Slow-cooked black lentils blended with butter, cream and rich Indian spices.",
    "Paneer Tikka":
      "Marinated paneer cubes grilled with spices for a smoky and flavorful taste.",
    "Margherita Pizza":
      "Classic pizza topped with tomato sauce, mozzarella cheese and fresh herbs.",
    "Farmhouse Pizza":
      "A loaded pizza topped with fresh vegetables, cheese and delicious seasoning.",
    "Alfredo Pasta":
      "Creamy white sauce pasta prepared with cheese, herbs and rich flavors.",
    "Arrabbiata Pasta":
      "Italian pasta tossed in a spicy tomato and garlic sauce.",
    "Garlic Bread":
      "Freshly baked bread topped with garlic butter and aromatic herbs.",
    "Classic Veg Burger":
      "A crispy vegetable patty served with fresh vegetables and delicious sauces.",
    "Cheese Burger":
      "A tasty burger layered with a vegetable patty, melted cheese and sauces.",
    "French Fries":
      "Golden crispy potato fries, freshly prepared and lightly seasoned.",
    "Peri Peri Fries":
      "Crispy golden fries tossed in spicy peri peri seasoning.",
    "Veg Sandwich":
      "Freshly prepared sandwich filled with vegetables, cheese and flavorful sauces.",
    "Butter Chicken":
      "Tender chicken pieces cooked in a rich, creamy and mildly spiced tomato gravy.",
    "Paneer Biryani":
      "Aromatic basmati rice cooked with paneer, herbs and traditional biryani spices.",
    "White Sauce Pasta":
      "Creamy pasta prepared with a smooth white sauce and Italian herbs.",
    "Paneer Tikka Masala":
      "Grilled paneer pieces simmered in a flavorful Indian masala gravy.",
  };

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

  // Add or remove food from wishlist
  const toggleWishlist = async (event, food) => {

    event.stopPropagation();

    try {

      const isFavorite = wishlistFoodIds.includes(food.id);

      setWishlistLoading(true);

      if (isFavorite) {

        const data = await removeFromWishlist(food.id);

        setWishlistFoodIds(data.foodIds || []);

        setToastMessage(
          `${food.name} removed from wishlist!`
        );

      } else {

        const data = await addToWishlist(food.id);

        setWishlistFoodIds(data.foodIds || []);

        setToastMessage(
          `${food.name} added to wishlist!`
        );
      }

    } catch (error) {

      console.error("Wishlist update error:", error);

      if (error.response?.status === 401) {
        setToastMessage("Please log in to use your wishlist.");
      } else {
        setToastMessage("Unable to update wishlist.");
      }

    } finally {
      setWishlistLoading(false);
    }
  };

  // Add food to cart
  const addToCart = (food) => {

    setCart((previousCart) => {

      const existingItem = previousCart.find(
        (item) => item.id === food.id
      );

      if (existingItem) {

        return previousCart.map((item) =>
          item.id === food.id
            ? {
                ...item,
                quantity: item.quantity + 1,
              }
            : item
        );
      }

      return [
        ...previousCart,
        { ...food, quantity: 1 },
      ];
    });

    showToast(food.name);
  };

  // Add selected food with chosen quantity
  const addSelectedFoodToCart = () => {

    if (!selectedFood) return;

    setCart((previousCart) => {

      const existingItem = previousCart.find(
        (item) => item.id === selectedFood.id
      );

      if (existingItem) {

        return previousCart.map((item) =>
          item.id === selectedFood.id
            ? {
                ...item,
                quantity: item.quantity + detailQuantity,
              }
            : item
        );
      }

      return [
        ...previousCart,
        { ...selectedFood, quantity: detailQuantity },
      ];
    });

    showToast(selectedFood.name);

    setSelectedFood(null);
    setDetailQuantity(1);
  };

  // Load all food items
  const handleLoadFoods = useCallback(async () => {

    try {

      setLoading(true);
      setMessage("");

      const data = await getAllFood();

      console.log("Food API response:", data);

      setFoods(
        Array.isArray(data)
          ? data
          : data.data || []
      );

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

  // Load logged-in user's wishlist
 useEffect(() => {

    const role = localStorage.getItem("role");

    if (role !== "USER") {
        setWishlistFoodIds([]);
        return;
    }

    const loadWishlist = async () => {
        try {
            setWishlistLoading(true);

            const data = await getWishlist();

            setWishlistFoodIds(data.foodIds || []);

        } catch (error) {
            console.error("Wishlist loading error:", error);
        } finally {
            setWishlistLoading(false);
        }
    };

    loadWishlist();

}, []);
  // Load ratings for all food items
  useEffect(() => {

    if (foods.length === 0) return;

    let cancelled = false;

    const loadFoodRatings = async () => {

      try {

        const results = await Promise.all(

          foods.map(async (food) => {

            try {

              const data = await getReviewsByFoodId(food.id);

              const foodReviews = Array.isArray(data)
                ? data
                : [];

              const average =
                foodReviews.length > 0
                  ? foodReviews.reduce(
                      (total, review) => total + review.rating,
                      0
                    ) / foodReviews.length
                  : 0;

              return {
                foodId: food.id,
                average,
                count: foodReviews.length,
              };

            } catch (error) {

              console.error(
                `Rating loading error for ${food.name}:`,
                error
              );

              return {
                foodId: food.id,
                average: 0,
                count: 0,
              };
            }
          })
        );

        if (cancelled) return;

        const ratingsMap = {};

        results.forEach((item) => {

          ratingsMap[item.foodId] = {
            average: item.average,
            count: item.count,
          };
        });

        setFoodRatings(ratingsMap);

      } catch (error) {

        console.error(
          "Unable to load food ratings:",
          error
        );
      }
    };

    loadFoodRatings();

    return () => {
      cancelled = true;
    };

  }, [foods]);

  // Load reviews when a food is selected
  useEffect(() => {

    if (!selectedFood) {

      setReviews([]);
      setReviewMessage("");

      return;
    }

    let cancelled = false;

    const loadReviews = async () => {

      try {

        setReviews([]);
        setReviewMessage("");

        const data = await getReviewsByFoodId(
          selectedFood.id
        );

        if (!cancelled) {
          setReviews(Array.isArray(data) ? data : []);
        }

      } catch (error) {

        console.error("Review loading error:", error);

        if (!cancelled) {
          setReviewMessage("Unable to load reviews.");
        }
      }
    };

    loadReviews();

    return () => {
      cancelled = true;
    };

  }, [selectedFood]);

  // Submit review
  const handleSubmitReview = async (event) => {

    event.preventDefault();

    if (!selectedFood) return;

    if (!reviewComment.trim()) {
      setReviewMessage("Please write a review.");
      return;
    }

    try {

      setReviewLoading(true);
      setReviewMessage("");

      await addReview({
        foodId: selectedFood.id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });

      setReviewMessage(
        "Your review was submitted successfully!"
      );

      setReviewComment("");
      setReviewRating(5);

      // Reload reviews
      const updatedReviews = await getReviewsByFoodId(
        selectedFood.id
      );

      const updatedList = Array.isArray(updatedReviews)
        ? updatedReviews
        : [];

      setReviews(updatedList);

      // Update food card rating
      const average =
        updatedList.length > 0
          ? updatedList.reduce(
              (total, review) => total + review.rating,
              0
            ) / updatedList.length
          : 0;

      setFoodRatings((previous) => ({
        ...previous,
        [selectedFood.id]: {
          average,
          count: updatedList.length,
        },
      }));

    } catch (error) {

      console.error("Review submission error:", error);

      const status = error.response?.status;

      if (status === 401) {

        setReviewMessage(
          "Please log in to submit a review."
        );

      } else if (status === 403) {

        setReviewMessage(
          "You can review this food only after it has been delivered to you."
        );

      } else if (status === 409) {

        setReviewMessage(
          "You have already reviewed this food."
        );

      } else {

        setReviewMessage(
          error.response?.data?.message ||
          "Unable to submit your review. Please try again."
        );
      }

    } finally {
      setReviewLoading(false);
    }
  };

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

  // Apply search, category, veg and price filters
  const filteredFoods = useMemo(() => {

    let result = foods.filter((food) => {

      const matchesSearch = food.name
        ?.toLowerCase()
        .includes(searchTerm.trim().toLowerCase());

      const matchesCategory =
        selectedCategory === "All" ||
        food.category?.toLowerCase() ===
          selectedCategory.toLowerCase();

      const matchesFoodType =
        limit ||
        !vegOnly ||
        food.foodType?.toUpperCase() === "VEG";

      const price = Number(food.price);

      let matchesPrice = Number.isFinite(price);

      // Quick price filters
      if (priceFilter === "under200") {

        matchesPrice =
          matchesPrice && price < 200;

      } else if (priceFilter === "200to400") {

        matchesPrice =
          matchesPrice &&
          price >= 200 &&
          price <= 400;

      } else if (priceFilter === "400to600") {

        matchesPrice =
          matchesPrice &&
          price > 400 &&
          price <= 600;

      } else if (priceFilter === "above600") {

        matchesPrice =
          matchesPrice && price > 600;
      }

      // Custom price range
      if (priceFilter === "custom") {

        const minPrice =
          customMinPrice.trim() === ""
            ? 0
            : Number(customMinPrice);

        const maxPrice =
          customMaxPrice.trim() === ""
            ? Infinity
            : Number(customMaxPrice);

        const validRange =
          Number.isFinite(minPrice) &&
          (maxPrice === Infinity ||
            Number.isFinite(maxPrice)) &&
          minPrice >= 0 &&
          minPrice <= maxPrice;

        matchesPrice =
          matchesPrice &&
          validRange &&
          price >= minPrice &&
          price <= maxPrice;
      }

      return (
        matchesSearch &&
        matchesCategory &&
        matchesFoodType &&
        matchesPrice
      );
    });

    // Sort food by price
    if (priceSort === "lowToHigh") {

      result.sort(
        (a, b) => Number(a.price) - Number(b.price)
      );

    } else if (priceSort === "highToLow") {

      result.sort(
        (a, b) => Number(b.price) - Number(a.price)
      );
    }

    return result;

  }, [
    foods,
    searchTerm,
    selectedCategory,
    vegOnly,
    limit,
    priceFilter,
    priceSort,
    customMinPrice,
    customMaxPrice,
  ]);

  // Limit dishes on Home page
  const displayedFoods = limit
    ? filteredFoods.slice(0, limit)
    : filteredFoods;

  // Clear all filters
  const clearAllFilters = () => {

    setSearchTerm("");
    setSelectedCategory("All");
    setVegOnly(false);

    setPriceSort("default");
    setPriceFilter("all");

    setCustomMinPrice("");
    setCustomMaxPrice("");
  };

  // Display stars
  const renderStars = (rating) => {

    return (

      <span className="review-stars">

        {[1, 2, 3, 4, 5].map((star) => (

          <span
            key={star}
            className={
              star <= Math.round(rating)
                ? "star-filled"
                : "star-empty"
            }
          >
            ★
          </span>

        ))}

      </span>
    );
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

      {/* Menu Toolbar */}
      {!limit && (

        <div className="menu-toolbar">

          {/* FIRST ROW: Search */}
          <div className="food-search toolbar-search">

            <input
              type="text"
              placeholder="Search food..."
              value={searchTerm}
              onChange={(event) =>
                setSearchTerm(event.target.value)
              }
            />

            {searchTerm && (

              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Clear search"
              >
                ×
              </button>

            )}

          </div>

          {/* SECOND ROW: All Filters */}
          <div className="menu-toolbar-options">

            {/* Categories */}
            {!loading && !message && foods.length > 0 && (

              <div className="food-category-filters toolbar-categories">

                {categories.map((category) => (

                  <button
                    key={category}
                    type="button"
                    className={
                      selectedCategory === category
                        ? "category-button active"
                        : "category-button"
                    }
                    onClick={() =>
                      setSelectedCategory(category)
                    }
                  >
                    {category}
                  </button>

                ))}

              </div>

            )}

            {/* Veg Only */}
            <div className="toolbar-veg">

              <span className="veg-indicator"></span>

              <span>Veg Only</span>

              <button
                type="button"
                className={`veg-toggle ${
                  vegOnly ? "active" : ""
                }`}
                role="switch"
                aria-checked={vegOnly}
                aria-label="Show vegetarian dishes only"
                onClick={() =>
                  setVegOnly((previous) => !previous)
                }
              >
                <span className="veg-toggle-circle"></span>
              </button>

            </div>

            {/* Price Sorting */}
            <div className="food-price-control toolbar-price-control">

              <label htmlFor="priceSort">
                Sort
              </label>

              <select
                id="priceSort"
                value={priceSort}
                onChange={(event) =>
                  setPriceSort(event.target.value)
                }
              >
                <option value="default">Default</option>

                <option value="lowToHigh">
                  Price: Low to High
                </option>

                <option value="highToLow">
                  Price: High to Low
                </option>

              </select>

            </div>

            {/* Price Filtering */}
            <div className="food-price-control toolbar-price-control">

              <label htmlFor="priceFilter">
                Price
              </label>

              <select
                id="priceFilter"
                value={priceFilter}
                onChange={(event) => {

                  setPriceFilter(event.target.value);

                  if (event.target.value !== "custom") {
                    setCustomMinPrice("");
                    setCustomMaxPrice("");
                  }

                }}
              >
                <option value="all">All Prices</option>

                <option value="under200">
                  Under ₹200
                </option>

                <option value="200to400">
                  ₹200–₹400
                </option>

                <option value="400to600">
                  ₹400–₹600
                </option>

                <option value="above600">
                  Above ₹600
                </option>

                <option value="custom">
                  Custom Range
                </option>

              </select>

            </div>

            {/* Custom Price Range */}
            {priceFilter === "custom" && (

              <div className="toolbar-custom-range">

                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Min ₹"
                  value={customMinPrice}
                  onChange={(event) =>
                    setCustomMinPrice(event.target.value)
                  }
                  aria-label="Minimum price"
                />

                <input
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Max ₹"
                  value={customMaxPrice}
                  onChange={(event) =>
                    setCustomMaxPrice(event.target.value)
                  }
                  aria-label="Maximum price"
                />

              </div>

            )}

            {/* Clear Filters */}
            <button
              type="button"
              className="toolbar-clear-button"
              onClick={clearAllFilters}
            >
              Clear
            </button>

          </div>

        </div>

      )}

      {/* Loading */}
      {loading && (
        <p>Loading food items...</p>
      )}

      {/* Error */}
      {!loading && message && (
        <p className="food-error">
          {message}
        </p>
      )}

      {/* Empty Menu */}
      {!loading && foods.length === 0 && !message && (
        <p>No food items available.</p>
      )}

      {/* No Search or Filter Results */}
      {!loading &&
        foods.length > 0 &&
        filteredFoods.length === 0 && (

          <p className="food-no-results">
            No food items found. Try another search or filter.
          </p>

        )}

      {/* Food Cards */}
      {!loading && displayedFoods.length > 0 && (

        <div className="food-grid">

          {displayedFoods.map((food) => {

            const rating = foodRatings[food.id];

            return (

              <div
                className="food-card"
                key={food.id}
                onClick={() => {

                  setSelectedFood(food);
                  setDetailQuantity(1);
                  setReviewRating(5);
                  setReviewComment("");
                  setReviewMessage("");

                }}
              >

                <div className="food-card-image">

                  <button
                    type="button"
                    className={`wishlist-heart ${
                      wishlistFoodIds.includes(food.id)
                        ? "active"
                        : ""
                    }`}
                    onClick={(event) =>
                      toggleWishlist(event, food)
                    }
                    disabled={wishlistLoading}
                    aria-label={
                      wishlistFoodIds.includes(food.id)
                        ? "Remove from wishlist"
                        : "Add to wishlist"
                    }
                  >
                    {wishlistFoodIds.includes(food.id)
                      ? "♥"
                      : "♡"}
                  </button>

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

                  <div className="food-type-badge">

                    <span
                      className={
                        food.foodType?.toUpperCase() === "VEG"
                          ? "food-type-dot veg-dot"
                          : "food-type-dot nonveg-dot"
                      }
                    ></span>

                    <span
                      className={
                        food.foodType?.toUpperCase() === "VEG"
                          ? "veg-text"
                          : "nonveg-text"
                      }
                    >
                      {food.foodType?.toUpperCase() === "VEG"
                        ? "VEG"
                        : "NON-VEG"}
                    </span>

                  </div>

                  <h3>{food.name}</h3>

                  <p>{food.category}</p>

                  {food.preparationTime && (
  <p className="food-preparation-time">
    🕒 {food.preparationTime} min
  </p>
)}

                  {/* Food Rating */}
                  <div className="food-card-rating">

                    {rating && rating.count > 0 ? (

                      <>

                        {renderStars(rating.average)}

                        <span>
                          {rating.average.toFixed(1)} ({rating.count})
                        </span>

                      </>

                    ) : (

                      <span className="no-rating">
                        No reviews yet
                      </span>

                    )}

                  </div>

                  <h4>₹{food.price}</h4>

                  <button
                    className="food-details-button"
                    type="button"
                    onClick={(event) => {

                      event.stopPropagation();

                      setSelectedFood(food);
                      setDetailQuantity(1);
                      setReviewRating(5);
                      setReviewComment("");
                      setReviewMessage("");

                    }}
                  >
                    View Details
                  </button>

                  <button
                    className="add-cart-button"
                    type="button"
                    onClick={(event) => {

                      event.stopPropagation();

                      addToCart(food);

                    }}
                  >
                    Add to Cart
                  </button>

                </div>

              </div>

            );

          })}

        </div>

      )}

      {/* Food Details Modal */}
      {selectedFood && (

        <div
          className="food-modal-overlay"
          onClick={() => {

            setSelectedFood(null);
            setDetailQuantity(1);

          }}
        >

          <div
            className="food-details-modal"
            onClick={(event) =>
              event.stopPropagation()
            }
          >

            <button
              className="food-modal-close"
              onClick={() => {

                setSelectedFood(null);
                setDetailQuantity(1);

              }}
              type="button"
              aria-label="Close food details"
            >
              ×
            </button>

            <div className="food-modal-image">

              <img
                src={
                  foodImages[selectedFood.name] ||
                  "/images/paneer-butter-masala.png"
                }
                alt={selectedFood.name}
              />

            </div>

            <div className="food-modal-content">

              <div className="food-type-badge">

                <span
                  className={
                    selectedFood.foodType?.toUpperCase() === "VEG"
                      ? "food-type-dot veg-dot"
                      : "food-type-dot nonveg-dot"
                  }
                ></span>

                <span
                  className={
                    selectedFood.foodType?.toUpperCase() === "VEG"
                      ? "veg-text"
                      : "nonveg-text"
                  }
                >
                  {selectedFood.foodType?.toUpperCase() === "VEG"
                    ? "VEG"
                    : "NON-VEG"}
                </span>

              </div>

              <h2>{selectedFood.name}</h2>

              {selectedFood.preparationTime && (
  <p className="food-preparation-time">
    🕒 Preparation Time: {selectedFood.preparationTime} min
  </p>
)}

              {/* Average Rating */}
              <div className="food-modal-rating">

                {foodRatings[selectedFood.id]?.count > 0 ? (

                  <>

                    {renderStars(
                      foodRatings[selectedFood.id].average
                    )}

                    <span>
                      {foodRatings[selectedFood.id].average.toFixed(1)}
                      {" "}
                      ({foodRatings[selectedFood.id].count} reviews)
                    </span>

                  </>

                ) : (

                  <span className="no-rating">
                    No reviews yet
                  </span>

                )}

              </div>

              <p className="food-modal-description">
                {foodDescriptions[selectedFood.name] ||
                  "A delicious dish prepared with fresh ingredients and flavorful spices."}
              </p>

              <h3 className="food-modal-price">
                ₹{selectedFood.price}
              </h3>

              <div className="food-quantity-selector">

                <span>Quantity</span>

                <div className="food-quantity-controls">

                  <button
                    type="button"
                    onClick={() =>
                      setDetailQuantity((quantity) =>
                        Math.max(1, quantity - 1)
                      )
                    }
                    disabled={detailQuantity <= 1}
                  >
                    −
                  </button>

                  <span>{detailQuantity}</span>

                  <button
                    type="button"
                    onClick={() =>
                      setDetailQuantity((quantity) =>
                        Math.min(20, quantity + 1)
                      )
                    }
                    disabled={detailQuantity >= 20}
                  >
                    +
                  </button>

                </div>

              </div>

              <div className="food-modal-total">
                Total: ₹
                {(selectedFood.price * detailQuantity).toFixed(2)}
              </div>

              <button
                className="food-modal-add-button"
                onClick={addSelectedFoodToCart}
                type="button"
              >
                Add {detailQuantity} to Cart
              </button>

              {/* Customer Reviews */}
              <div className="food-reviews-section">

                <h3>Customer Reviews</h3>

                {reviewMessage && (

                  <p className="review-message">
                    {reviewMessage}
                  </p>

                )}

                {reviews.length === 0 ? (

                  <p className="no-reviews">
                    No reviews yet. Be the first to review this dish!
                  </p>

                ) : (

                  <div className="reviews-list">

                    {reviews.map((review) => (

                      <div
                        className="review-item"
                        key={review.id}
                      >

                        <div className="review-header">

                          <strong>
                            {review.customerName || "Customer"}
                          </strong>

                          <span className="review-date">
                            {review.reviewDate
                              ? new Date(
                                  review.reviewDate
                                ).toLocaleDateString()
                              : ""}
                          </span>

                        </div>

                        {renderStars(review.rating)}

                        <p>{review.comment}</p>

                      </div>

                    ))}

                  </div>

                )}

                {/* Add Review Form */}
                <form
                  className="review-form"
                  onSubmit={handleSubmitReview}
                >

                  <h4>Write a Review</h4>

                  <label>Your Rating</label>

                  <div className="review-rating-input">

                    {[1, 2, 3, 4, 5].map((star) => (

                      <button
                        key={star}
                        type="button"
                        className={
                          star <= reviewRating
                            ? "rating-star selected"
                            : "rating-star"
                        }
                        onClick={() =>
                          setReviewRating(star)
                        }
                        aria-label={`Rate ${star} stars`}
                      >
                        ★
                      </button>

                    ))}

                  </div>

                  <label htmlFor="review-comment">
                    Your Review
                  </label>

                  <textarea
                    id="review-comment"
                    value={reviewComment}
                    onChange={(event) =>
                      setReviewComment(event.target.value)
                    }
                    placeholder="Share your experience with this dish..."
                    rows="3"
                    required
                  />

                  <button
                    type="submit"
                    className="submit-review-button"
                    disabled={reviewLoading}
                  >
                    {reviewLoading
                      ? "Submitting..."
                      : "Submit Review"}
                  </button>

                </form>

              </div>

            </div>

          </div>

        </div>

      )}

    </div>
  );
}

export default FoodList;
