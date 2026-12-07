
import { useState, useEffect } from "react";
import api from "../services/api";
import createGroupWebSocket from "../services/groupWebSocketService";
import "./CraveTogether.css";

// Food image paths
const foodImages = {
    "Paneer Tikka Masala": "/images/paneer-butter-masala.png",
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
    "Peri Peri Fries": "/images/peri-peri-fries.png"
};

function CraveTogether() {

    const [groupCode, setGroupCode] = useState("");
    const [existingGroupCode, setExistingGroupCode] = useState("");

    const [createdGroup, setCreatedGroup] = useState(null);
    const [joinedGroup, setJoinedGroup] = useState(null);
    const [currentUser, setCurrentUser] = useState(null);

    const [foods, setFoods] = useState([]);
    const [groupCart, setGroupCart] = useState(null);
    const [groupVotes, setGroupVotes] = useState([]);

    const [loading, setLoading] = useState(false);
    const [cartLoading, setCartLoading] = useState(false);
    const [restoringGroup, setRestoringGroup] = useState(true);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const activeGroup = createdGroup || joinedGroup;

    const isHost =
        currentUser &&
        activeGroup &&
        currentUser.id === activeGroup.hostUserId;

    // Fetch logged-in user's profile
    useEffect(() => {

        const fetchProfile = async () => {

            try {
                const response = await api.get("/auth/profile");
                setCurrentUser(response.data);

            } catch (err) {

                console.error("Profile loading error:", err);

                setError(
                    "Unable to load your profile. Please log in again."
                );

            }

        };

        fetchProfile();

    }, []);

    // Restore previous dining group after page refresh
    useEffect(() => {

        if (!currentUser) return;

        let cancelled = false;

        const restoreGroup = async () => {

            const savedGroupCode =
                localStorage.getItem("activeDiningGroup");

            if (!savedGroupCode) {
                setRestoringGroup(false);
                return;
            }

            try {

                setRestoringGroup(true);

                const response = await api.get(
                    `/dining-groups/${savedGroupCode}`
                );

                if (!cancelled) {

                    setJoinedGroup(response.data);
                    setCreatedGroup(null);

                    setMessage(
                        "Your previous dining group has been restored!"
                    );

                }

            } catch (err) {

                console.error("Group restoration error:", err);

                if (!cancelled) {

                    // Remove saved code only if the group is
                    // missing or the user is no longer a member.
                    if (
                        err.response?.status === 403 ||
                        err.response?.status === 404
                    ) {
                        localStorage.removeItem("activeDiningGroup");
                    }

                    setError(
                        err.response?.data?.message ||
                        "Unable to restore your previous dining group."
                    );

                }

            } finally {

                if (!cancelled) {
                    setRestoringGroup(false);
                }

            }

        };

        restoreGroup();

        return () => {
            cancelled = true;
        };

    }, [currentUser]);

    // Save active group code automatically
    useEffect(() => {

        if (activeGroup?.groupCode) {

            localStorage.setItem(
                "activeDiningGroup",
                activeGroup.groupCode
            );

        }

    }, [activeGroup?.groupCode]);

    // Connect to real-time shared group cart
    useEffect(() => {

        if (
            !activeGroup?.groupCode ||
            activeGroup.status !== "OPEN" ||
            !currentUser
        ) {
            return;
        }

        let client;

        try {
            client = createGroupWebSocket(
                activeGroup.groupCode,
                (updatedCart) => {
                    console.log("Received real-time cart update:", updatedCart);
                    setGroupCart(updatedCart);
                },
                (updatedVotes) => {
                    console.log("Received real-time voting update:", updatedVotes);
                    setGroupVotes(updatedVotes);
                }
            );
        } catch (err) {
            console.error("Unable to connect to group WebSocket:", err);
            setError("Unable to connect to real-time group updates.");
        }

        // Disconnect when the group changes or component unmounts
        return () => {
            if (client) {
                client.deactivate();
            }
        };

    }, [activeGroup?.groupCode, activeGroup?.status, currentUser]);

    // Fetch food menu and shared cart
    useEffect(() => {

        if (!activeGroup?.groupCode) {
            setFoods([]);
            setGroupCart(null);
            setGroupVotes([]);
            return;
        }

        const fetchGroupData = async () => {

            try {

                setCartLoading(true);
                setError("");

                const [foodResponse, cartResponse, votesResponse] = await Promise.all([

                    api.get("/all-food"),

                    api.get(
                        `/dining-groups/${activeGroup.groupCode}/cart`
                    ),

                    api.get(
                        `/dining-groups/${activeGroup.groupCode}/votes`
                    )

                ]);

                setFoods(foodResponse.data.data || []);

                setGroupCart(
                    cartResponse.data.data || cartResponse.data
                );

                setGroupVotes(
                    votesResponse.data.data || votesResponse.data || []
                );

            } catch (err) {

                console.error("Group data loading error:", err);

                setError(
                    err.response?.data?.message ||
                    "Unable to load the food menu or group cart."
                );

            } finally {

                setCartLoading(false);

            }

        };

        fetchGroupData();

    }, [activeGroup?.groupCode]);

    // Create a new dining group
    const createGroup = async () => {

        try {

            setLoading(true);
            setMessage("");
            setError("");

            const response = await api.post(
                "/dining-groups/create"
            );

            setCreatedGroup(response.data);
            setJoinedGroup(null);

            setMessage("Your dining group has been created!");

        } catch (err) {

            setError(
                err.response?.data?.message ||
                "Unable to create group. Please try again."
            );

        } finally {

            setLoading(false);

        }

    };

    // Join an existing dining group
    const joinGroup = async () => {

        if (!groupCode.trim()) {
            setError("Please enter a group invitation code.");
            return;
        }

        try {

            setLoading(true);
            setMessage("");
            setError("");

            const response = await api.post(
                `/dining-groups/join/${groupCode.trim().toUpperCase()}`
            );

            setJoinedGroup(response.data);
            setCreatedGroup(null);

            setMessage("You have successfully joined the group!");

        } catch (err) {

            setError(
                err.response?.data?.message ||
                "Unable to join group. Please check the code."
            );

        } finally {

            setLoading(false);

        }

    };

    // Open an existing group
    const openExistingGroup = async () => {

        if (!existingGroupCode.trim()) {
            setError("Please enter your group invitation code.");
            return;
        }

        try {

            setLoading(true);
            setMessage("");
            setError("");

            const response = await api.get(
                `/dining-groups/${existingGroupCode.trim().toUpperCase()}`
            );

            setJoinedGroup(response.data);
            setCreatedGroup(null);

            setMessage("Your existing dining group has been opened!");

        } catch (err) {

            setError(
                err.response?.data?.message ||
                "Unable to open group. Check the invitation code."
            );

        } finally {

            setLoading(false);

        }

    };

    // Leave the current dining group
    const leaveGroup = async () => {

        if (!activeGroup) return;

        const confirmed = window.confirm(
            isHost
                ? "You are the host. If you leave, the first remaining member will become the new host. Do you want to continue?"
                : "Are you sure you want to leave this dining group?"
        );

        if (!confirmed) return;

        try {
            setLoading(true);
            setMessage("");
            setError("");

            await api.post(
                `/dining-groups/${activeGroup.groupCode}/leave`
            );

            // Disconnect from the group and clear its local data
            localStorage.removeItem("activeDiningGroup");
            setCreatedGroup(null);
            setJoinedGroup(null);
            setGroupCart(null);
            setGroupVotes([]);
            setFoods([]);

            setMessage(
                "You have left the dining group. You can create or join another group."
            );

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to leave the dining group. Please try again."
            );
        } finally {
            setLoading(false);
        }
    };

    // Close dining group (Host only)
const closeGroup = async () => {

    if (!activeGroup) return;

    try {
        setLoading(true);
        setMessage("");
        setError("");

        await api.put(
            `/dining-groups/${activeGroup.groupCode}/close`
        );

        // Clear the active group from the frontend
        setCreatedGroup(null);
        setJoinedGroup(null);

        // Clear saved group from browser storage
        localStorage.removeItem("activeDiningGroup");

        // Clear cart and food menu
        setGroupCart(null);
        setFoods([]);

        setMessage(
            "Your dining group has been closed. You can create or join another group."
        );

    } catch (err) {

        setError(
            err.response?.data?.message ||
            "Unable to close group. Please try again."
        );

    } finally {
        setLoading(false);
    }
};

    // Add food to shared group cart
    const addFoodToCart = async (foodId) => {

        try {

            setCartLoading(true);
            setMessage("");
            setError("");

            const response = await api.post(
                `/dining-groups/${activeGroup.groupCode}/cart/add/${foodId}`,
                null,
                {
                    params: {
                        quantity: 1
                    }
                }
            );

            setGroupCart(
                response.data.data || response.data
            );

            setMessage("Food added to your group cart!");

        } catch (err) {

            setError(
                err.response?.data?.message ||
                "Unable to add food to the group cart."
            );

        } finally {

            setCartLoading(false);

        }

    };

    // Update quantity of your own cart item
    const updateCartQuantity = async (foodId, quantity) => {

        if (quantity <= 0) return;

        try {

            setCartLoading(true);
            setMessage("");
            setError("");

            const response = await api.put(
                `/dining-groups/${activeGroup.groupCode}/cart/update/${foodId}`,
                null,
                {
                    params: {
                        quantity
                    }
                }
            );

            setGroupCart(
                response.data.data || response.data
            );

        } catch (err) {

            setError(
                err.response?.data?.message ||
                "Unable to update food quantity."
            );

        } finally {

            setCartLoading(false);

        }

    };

    // Remove your own cart item
    const removeCartItem = async (foodId) => {

        try {

            setCartLoading(true);
            setMessage("");
            setError("");

            const response = await api.delete(
                `/dining-groups/${activeGroup.groupCode}/cart/remove/${foodId}`
            );

            setGroupCart(
                response.data.data || response.data
            );

            setMessage("Food removed from your cart.");

        } catch (err) {

            setError(
                err.response?.data?.message ||
                "Unable to remove food from the cart."
            );

        } finally {

            setCartLoading(false);

        }

    };


    // Propose a food item for group voting
    const proposeFood = async (foodId) => {

        try {
            setMessage("");
            setError("");

            const response = await api.post(
                `/dining-groups/${activeGroup.groupCode}/votes/propose/${foodId}`
            );

            const newVote = response.data.data || response.data;

            setGroupVotes((prevVotes) => [
                ...prevVotes.filter(
                    (vote) => vote.foodId !== newVote.foodId
                ),
                newVote
            ]);

            setMessage("Food proposed successfully!");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to propose this food."
            );
        }
    };


    // Upvote, downvote or remove your vote
    const castVote = async (foodId, voteType) => {

        try {
            setError("");

            const response = await api.put(
                `/dining-groups/${activeGroup.groupCode}/votes/${foodId}`,
                null,
                {
                    params: {
                        voteType
                    }
                }
            );

            const updatedVote = response.data.data || response.data;

            setGroupVotes((prevVotes) =>
                prevVotes.map((vote) =>
                    vote.foodId === foodId ? updatedVote : vote
                )
            );

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to submit your vote."
            );
        }
    };


    // Delete a food proposal
    const deleteProposal = async (foodId) => {

        try {
            setError("");

            await api.delete(
                `/dining-groups/${activeGroup.groupCode}/votes/${foodId}`
            );

            setGroupVotes((prevVotes) =>
                prevVotes.filter(
                    (vote) => vote.foodId !== foodId
                )
            );

            setMessage("Food proposal deleted successfully!");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete this proposal."
            );
        }
    };


    const cartItems = groupCart?.items || [];
    const cartTotal = groupCart?.totalAmount || 0;

    return (

        <div className="crave-together-page">

            {/* Hero Section */}
            <section className="ct-hero">

                <span className="ct-tag">
                    GOOD FOOD. GREAT COMPANY.
                </span>

                <h1>
                    Crave <span>Together.</span>
                </h1>

                <p>
                    Great meals are better when shared.
                    Create a dining group, invite your friends,
                    and decide what everyone wants to eat.
                </p>

            </section>

            {/* Restoring Group Message */}
            {restoringGroup && (
                <div className="ct-message">
                    Restoring your previous dining group...
                </div>
            )}

            {/* Create, Join and Open Group */}
            {!activeGroup && !restoringGroup && (

                <section className="ct-actions">

                    {/* Create Group */}
                    <div className="ct-card">

                        <div className="ct-icon">＋</div>

                        <h2>Create a Group</h2>

                        <p>
                            Start a new dining group and invite
                            your friends using a unique code.
                        </p>

                        <button
                            onClick={createGroup}
                            disabled={loading || !currentUser}
                        >
                            {loading ? "Please wait..." : "Create Group"}
                        </button>

                    </div>

                    {/* Join Group */}
                    <div className="ct-card">

                        <div className="ct-icon">↗</div>

                        <h2>Join a Group</h2>

                        <p>
                            Already have an invitation code?
                            Join your friends' dining group.
                        </p>

                        <input
                            type="text"
                            placeholder="Enter invitation code"
                            value={groupCode}
                            onChange={(e) =>
                                setGroupCode(e.target.value.toUpperCase())
                            }
                        />

                        <button
                            onClick={joinGroup}
                            disabled={loading || !currentUser}
                        >
                            {loading ? "Please wait..." : "Join Group"}
                        </button>

                    </div>

                    {/* Open Existing Group */}
                    <div className="ct-card">

                        <div className="ct-icon">↻</div>

                        <h2>Open Existing Group</h2>

                        <p>
                            Already a member? Enter your invitation code
                            to reopen your dining group.
                        </p>

                        <input
                            type="text"
                            placeholder="Enter your group code"
                            value={existingGroupCode}
                            onChange={(e) =>
                                setExistingGroupCode(e.target.value.toUpperCase())
                            }
                        />

                        <button
                            onClick={openExistingGroup}
                            disabled={loading || !currentUser}
                        >
                            {loading ? "Please wait..." : "Open Group"}
                        </button>

                    </div>

                </section>

            )}

            {/* Success Message */}
            {message && (
                <div className="ct-message">
                    {message}
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="ct-error">
                    {error}
                </div>
            )}

            {/* Active Dining Group */}
            {activeGroup && (

                <>

                    {/* Dining Group Details */}
                    <section className="ct-group-details">

                        <h2>Your Dining Group</h2>

                        <div className="ct-code">

                            <span>INVITATION CODE</span>

                            <strong>
                                {activeGroup.groupCode}
                            </strong>

                        </div>

                        <p>
                            Host: {activeGroup.hostUsername}
                        </p>

                        <p>
                            Status: {activeGroup.status}
                        </p>

                        {/* Leave Group */}
                        <button
                            className="ct-close-button"
                            onClick={leaveGroup}
                            disabled={loading}
                        >
                            {loading ? "Please wait..." : "Leave Group"}
                        </button>

                        {/* Close Group - Host Only */}
                        {isHost && activeGroup.status === "OPEN" && (

                            <button
                                className="ct-close-button"
                                onClick={closeGroup}
                                disabled={loading}
                            >
                                {loading ? "Closing..." : "Close Group"}
                            </button>

                        )}

                        {activeGroup.status === "CLOSED" && (

                            <div className="ct-closed-actions">
                                <p className="ct-closed-message">
                                    This dining group is closed.
                                </p>

                                <p>
                                    You can start a fresh dining group and invite
                                    your friends with a new invitation code.
                                </p>

                                <button
    className="ct-new-group-button"
    onClick={createGroup}
    disabled={loading}
>
    {loading ? (
        "Creating Group..."
    ) : (
        <>
            <span>＋</span> Create New Group
        </>
    )}
</button>
                            </div>

                        )}

                        {/* Group Members */}
                        <h3>
                            Members ({activeGroup.members?.length || 0})
                        </h3>

                        <div className="ct-members">

                            {activeGroup.members?.map((member) => (

                                <div
                                    className="ct-member"
                                    key={member.userId}
                                >

                                    {member.username}

                                    {member.userId === activeGroup.hostUserId
                                        ? " (Host)"
                                        : ""}

                                </div>

                            ))}

                        </div>

                    </section>

                    {/* Active group features are available only while the group is open */}
                    {activeGroup.status === "OPEN" && (
                        <>
                    {/* Shared Group Cart - ABOVE FOOD MENU */}
                    <section className="ct-cart-section">

                        <div className="ct-cart-heading">

                            <div>
                                <h2>Shared Group Cart</h2>

                                <p>
                                    See what everyone has added.
                                </p>
                            </div>

                            <span className="ct-cart-count">
                                {cartItems.length} Items
                            </span>

                        </div>

                        {cartLoading && (
                            <p className="ct-cart-loading">
                                Updating group cart...
                            </p>
                        )}

                        {cartItems.length === 0 ? (

                            <div className="ct-empty-cart">

                                <h3>Your group cart is empty</h3>

                                <p>
                                    Choose your favourite dishes below
                                    and add them to the shared cart.
                                </p>

                            </div>

                        ) : (

                            <>

                                <div className="ct-cart-items">

                                    {cartItems.map((item) => {

                                        const isMyItem =
                                            item.addedByUserId === currentUser?.id;

                                        return (

                                            <div
                                                className="ct-cart-item"
                                                key={`${item.foodId}-${item.addedByUserId}`}
                                            >

                                                <div className="ct-cart-info">

                                                    <h3>
                                                        {item.foodName}
                                                    </h3>

                                                    <p className="ct-added-by">
                                                        Added by: {item.addedByUsername}
                                                        {isMyItem ? " (You)" : ""}
                                                    </p>

                                                    <p>
                                                        ₹{Number(item.price).toFixed(2)}
                                                        {" × "}
                                                        {item.quantity}
                                                    </p>

                                                </div>

                                                <strong className="ct-item-subtotal">
                                                    ₹{(
                                                        item.price * item.quantity
                                                    ).toFixed(2)}
                                                </strong>

                                                {isMyItem && (

                                                    <div className="ct-cart-controls">

                                                        <button
                                                            onClick={() =>
                                                                updateCartQuantity(
                                                                    item.foodId,
                                                                    item.quantity - 1
                                                                )
                                                            }
                                                            disabled={
                                                                cartLoading ||
                                                                item.quantity <= 1 ||
                                                                activeGroup.status !== "OPEN"
                                                            }
                                                        >
                                                            −
                                                        </button>

                                                        <span>
                                                            {item.quantity}
                                                        </span>

                                                        <button
                                                            onClick={() =>
                                                                updateCartQuantity(
                                                                    item.foodId,
                                                                    item.quantity + 1
                                                                )
                                                            }
                                                            disabled={
                                                                cartLoading ||
                                                                activeGroup.status !== "OPEN"
                                                            }
                                                        >
                                                            +
                                                        </button>

                                                        <button
                                                            className="ct-remove-button"
                                                            onClick={() =>
                                                                removeCartItem(item.foodId)
                                                            }
                                                            disabled={
                                                                cartLoading ||
                                                                activeGroup.status !== "OPEN"
                                                            }
                                                        >
                                                            Remove
                                                        </button>

                                                    </div>

                                                )}

                                            </div>

                                        );

                                    })}

                                </div>

                                <div className="ct-cart-total">

                                    <span>Group Total</span>

                                    <strong>
                                        ₹{Number(cartTotal).toFixed(2)}
                                    </strong>

                                </div>

                            </>

                        )}

                    </section>


{/* Group Food Voting */}
<section className="ct-voting-section">

    <div className="ct-menu-heading">
        <h2>Group Food Voting</h2>
        <p>
            Decide together! Vote for the dishes your group wants.
        </p>
    </div>

    {groupVotes.length === 0 ? (

        <div className="ct-empty-cart">
            <h3>No food proposals yet</h3>
            <p>
                Propose dishes from the food menu below
                to start voting.
            </p>
        </div>

    ) : (

        <div className="ct-food-grid">

            {groupVotes.map((vote) => {

                const upvotes =
                    vote.upvotedByUserIds || [];

                const downvotes =
                    vote.downvotedByUserIds || [];

                const myUpvote =
                    upvotes.includes(currentUser?.id);

                const myDownvote =
                    downvotes.includes(currentUser?.id);

                const canDelete =
                    vote.proposedByUserId === currentUser?.id ||
                    isHost;

                return (

                    <div
                        className="ct-food-card"
                        key={vote.id}
                    >

                        <div className="ct-food-content">

                            <h3>{vote.foodName}</h3>

                            <p className="ct-food-price">
                                ₹{Number(vote.price).toFixed(2)}
                            </p>

                            <p>
                                Proposed by: {vote.proposedByUsername}
                            </p>

                            <div className="ct-vote-counts">

                                <span>
                                    👍 {upvotes.length}
                                </span>

                                <span>
                                    👎 {downvotes.length}
                                </span>

                            </div>

                            <div className="ct-vote-controls">

                                <button
                                    onClick={() =>
                                        castVote(
                                            vote.foodId,
                                            myUpvote ? "NONE" : "UP"
                                        )
                                    }
                                    disabled={activeGroup.status !== "OPEN"}
                                >
                                    {myUpvote ? "Remove Upvote" : "👍 Upvote"}
                                </button>

                                <button
                                    onClick={() =>
                                        castVote(
                                            vote.foodId,
                                            myDownvote ? "NONE" : "DOWN"
                                        )
                                    }
                                    disabled={activeGroup.status !== "OPEN"}
                                >
                                    {myDownvote ? "Remove Downvote" : "👎 Downvote"}
                                </button>

                            </div>

                            {canDelete && (

                                <button
                                    className="ct-remove-button"
                                    onClick={() =>
                                        deleteProposal(vote.foodId)
                                    }
                                    disabled={activeGroup.status !== "OPEN"}
                                >
                                    Delete Proposal
                                </button>

                            )}

                        </div>

                    </div>

                );

            })}

        </div>

    )}

</section>


                    {/* Food Menu */}
                    <section className="ct-menu-section">

                        <div className="ct-menu-heading">

                            <h2>Choose Your Food</h2>

                            <p>
                                Add your favourite dishes to the shared group cart.
                            </p>

                        </div>

                        <div className="ct-food-grid">

                            {foods.map((food) => (

                                <div
                                    className="ct-food-card"
                                    key={food.id}
                                >

                                    <img
                                        src={
                                            food.imageUrl ||
                                            foodImages[food.name] ||
                                            "/images/default-food.png"
                                        }
                                        alt={food.name}
                                        className="ct-food-image"
                                        loading="lazy"
                                        onError={(e) => {
                                            e.currentTarget.onerror = null;
                                            e.currentTarget.src =
                                                "/images/default-food.png";
                                        }}
                                    />

                                    <div className="ct-food-content">

                                        <h3>
                                            {food.name}
                                        </h3>

                                        <p className="ct-food-category">
                                            {food.category || "Food"}
                                        </p>

                                        <p className="ct-food-price">
                                            ₹{Number(food.price).toFixed(2)}
                                        </p>

                                        <button
                                            onClick={() =>
                                                addFoodToCart(food.id)
                                            }
                                            disabled={
                                                cartLoading ||
                                                activeGroup.status !== "OPEN"
                                            }
                                        >
                                            Add to Group Cart
                                        </button>

                                        <button
                                            onClick={() =>
                                                proposeFood(food.id)
                                            }
                                            disabled={
                                                activeGroup.status !== "OPEN" ||
                                                groupVotes.some(
                                                    (vote) => vote.foodId === food.id
                                                )
                                            }
                                        >
                                            {groupVotes.some(
                                                (vote) => vote.foodId === food.id
                                            )
                                                ? "Already Proposed"
                                                : "Propose for Voting"}
                                        </button>

                                    </div>

                                </div>

                            ))}

                        </div>

                        {foods.length === 0 && !cartLoading && (

                            <p className="ct-no-food">
                                No food items are currently available.
                            </p>

                        )}

                    </section>
                        </>
                    )}

                </>

            )}

        </div>

    );
}

export default CraveTogether;
