
import { useEffect, useState } from "react";
import api from "../services/api";

const initialForm = {
  label: "HOME",
  fullName: "",
  mobileNumber: "",
  houseNumber: "",
  street: "",
  landmark: "",
  city: "",
  state: "",
  pincode: "",
  defaultAddress: false,
};

function MyAddresses() {
  const [addresses, setAddresses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState(null);
  const [detectingLocation, setDetectingLocation] = useState(false);
const [locationMessage, setLocationMessage] = useState("");

  const fetchAddresses = async () => {
    try {
      const response = await api.get("/addresses");
      setAddresses(response.data);
    } catch (error) {
      console.error("Failed to fetch addresses:", error);
      setError("Unable to load your saved addresses.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAddresses();
  }, []);

  const handleUseCurrentLocation = () => {
  if (!navigator.geolocation) {
    setLocationMessage("Geolocation is not supported by your browser.");
    return;
  }

  setDetectingLocation(true);
  setLocationMessage("");

  navigator.geolocation.getCurrentPosition(
   async (position) => {
  try {
    const latitude = position.coords.latitude;
    const longitude = position.coords.longitude;

    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`
    );

    if (!response.ok) {
      throw new Error("Unable to fetch address.");
    }

    const data = await response.json();
    const address = data.address || {};

    setFormData((previous) => ({
      ...previous,
      houseNumber: address.house_number || previous.houseNumber,
      street:
        address.road ||
        address.pedestrian ||
        address.residential ||
        previous.street,
      landmark:
        address.suburb ||
        address.neighbourhood ||
        previous.landmark,
      city:
        address.city ||
        address.town ||
        address.village ||
        previous.city,
      state: address.state || previous.state,
      pincode: address.postcode || previous.pincode,
    }));

    setLocationMessage("Address detected! Please review the details.");
  } catch (error) {
    console.error("Reverse geocoding error:", error);
    setLocationMessage("Unable to convert location into an address. Please enter it manually.");
  } finally {
    setDetectingLocation(false);
  }
},
    (error) => {
      console.error("Location error:", error);

      setDetectingLocation(false);
      setLocationMessage(
        "Unable to detect location. Please allow location permission."
      );
    },
    {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 0,
    }
  );
};

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");

     if (editingAddressId) {
  await api.put(`/addresses/${editingAddressId}`, formData);
} else {
  await api.post("/addresses", formData);
}

await fetchAddresses();

setFormData(initialForm);
setEditingAddressId(null);
setShowForm(false);
    } catch (error) {
      console.error("Failed to save address:", error);
      setError(
        error.response?.data?.message ||
        "Unable to save address. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (address) => {
  setEditingAddressId(address.id);

  setFormData({
    label: address.label,
    fullName: address.fullName,
    mobileNumber: address.mobileNumber,
    houseNumber: address.houseNumber,
    street: address.street,
    landmark: address.landmark || "",
    city: address.city,
    state: address.state,
    pincode: address.pincode,
    defaultAddress: address.defaultAddress,
  });

  setShowForm(true);
};

  const handleDelete = async (addressId) => {
  const confirmed = window.confirm(
    "Are you sure you want to delete this address?"
  );

  if (!confirmed) return;

  try {
    await api.delete(`/addresses/${addressId}`);

    await fetchAddresses();
  } catch (error) {
    console.error("Failed to delete address:", error);
    setError("Unable to delete address.");
  }
};

const handleSetDefault = async (addressId) => {
  try {
    await api.put(`/addresses/${addressId}/default`);

    await fetchAddresses();
  } catch (error) {
    console.error("Failed to update default address:", error);
    setError("Unable to set default address.");
  }
};

  if (loading) {
    return <p>Loading your addresses...</p>;
  }

  return (
    <section className="addresses-page">
      <h1>My Addresses</h1>
      <p>Manage your saved delivery addresses.</p>

      {error && <p className="error-message">{error}</p>}

      <button
        type="button"
        onClick={() => setShowForm(!showForm)}
      >
        {showForm ? "Cancel" : "+ Add New Address"}
      </button>

      {showForm && (
        <form onSubmit={handleSubmit} className="address-form">
          <h2>{editingAddressId ? "Edit Address" : "Add New Address"}</h2>
          <button
  type="button"
  onClick={handleUseCurrentLocation}
  disabled={detectingLocation}
>
  {detectingLocation
    ? "Detecting Location..."
    : "📍 Use My Current Location"}
</button>

{locationMessage && (
  <p>{locationMessage}</p>
)}

          <label>Address Type</label>
          <select
            name="label"
            value={formData.label}
            onChange={handleChange}
          >
            <option value="HOME">Home</option>
            <option value="WORK">Work</option>
            <option value="OTHER">Other</option>
          </select>

          <label>Full Name</label>
          <input
            name="fullName"
            value={formData.fullName}
            onChange={handleChange}
            required
          />

          <label>Mobile Number</label>
          <input
            name="mobileNumber"
            type="tel"
            pattern="[0-9]{10}"
            maxLength="10"
            value={formData.mobileNumber}
            onChange={handleChange}
            required
          />

          <label>House / Flat Number</label>
          <input
            name="houseNumber"
            value={formData.houseNumber}
            onChange={handleChange}
            required
          />

          <label>Street</label>
          <input
            name="street"
            value={formData.street}
            onChange={handleChange}
            required
          />

          <label>Landmark</label>
          <input
            name="landmark"
            value={formData.landmark}
            onChange={handleChange}
          />

          <label>City</label>
          <input
            name="city"
            value={formData.city}
            onChange={handleChange}
            required
          />

          <label>State</label>
          <input
            name="state"
            value={formData.state}
            onChange={handleChange}
            required
          />

          <label>Pincode</label>
          <input
            name="pincode"
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength="6"
            value={formData.pincode}
            onChange={handleChange}
            required
          />

          <label>
            <input
              type="checkbox"
              name="defaultAddress"
              checked={formData.defaultAddress}
              onChange={handleChange}
            />
            Set as default address
          </label>

         <button type="submit" disabled={saving}>
  {saving
    ? "Saving..."
    : editingAddressId
    ? "Update Address"
    : "Save Address"}
</button>
        </form>
      )}

      {addresses.length === 0 ? (
        <p>No saved addresses yet. Add your first address.</p>
      ) : (
        <div className="address-list">
          {addresses.map((address) => (
            <div className="address-card" key={address.id}>
              <h3>{address.label}</h3>
              <p>{address.fullName}</p>
              <p>{address.mobileNumber}</p>
              <p>
                {address.houseNumber}, {address.street}
              </p>
              {address.landmark && <p>{address.landmark}</p>}
              <p>
                {address.city}, {address.state} - {address.pincode}
              </p>

              {address.defaultAddress && (
                <span>Default Address</span>
              )}
              <div className="address-actions">

  {!address.defaultAddress && (
    <button
      type="button"
      onClick={() => handleSetDefault(address.id)}
    >
      Set as Default
    </button>
  )}

  <button
    type="button"
    onClick={() => handleDelete(address.id)}
  >
    Delete
  </button>

  <button
  type="button"
  onClick={() => handleEdit(address)}
>
  Edit
</button>

</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default MyAddresses;
