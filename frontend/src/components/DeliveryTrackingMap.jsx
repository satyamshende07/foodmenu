
import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
  useMap,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";

// Automatically move the map when new GPS coordinates arrive
function MapUpdater({ latitude, longitude }) {
  const map = useMap();

  useEffect(() => {
    map.flyTo([latitude, longitude], 16, {
      animate: true,
      duration: 1,
    });
  }, [latitude, longitude, map]);

  return null;
}

function DeliveryTrackingMap({ location }) {

  // Wait until the first GPS update arrives
  if (
    !location ||
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude)
  ) {
    return (
      <div className="delivery-map-waiting">
        <h3>Waiting for delivery partner location...</h3>
        <p>Your delivery partner's location will appear here.</p>
      </div>
    );
  }

  const { latitude, longitude } = location;

  return (
    <div className="delivery-tracking-map">

      <h3>Live Delivery Location</h3>

      <MapContainer
        center={[latitude, longitude]}
        zoom={16}
        scrollWheelZoom={true}
        style={{
          height: "350px",
          width: "100%",
          borderRadius: "12px",
        }}
      >

        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapUpdater
          latitude={latitude}
          longitude={longitude}
        />

        <CircleMarker
          center={[latitude, longitude]}
          radius={10}
          pathOptions={{
            color: "#ffffff",
            fillColor: "#e63946",
            fillOpacity: 1,
            weight: 3,
          }}
        >
          <Popup>
            Delivery Partner's Current Location
          </Popup>
        </CircleMarker>

      </MapContainer>

      <p>
        Latitude: {latitude.toFixed(6)}
      </p>

      <p>
        Longitude: {longitude.toFixed(6)}
      </p>

    </div>
  );
}

export default DeliveryTrackingMap;
