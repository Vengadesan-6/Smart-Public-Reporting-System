
import { useEffect, useState } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  useMapEvents,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const defaultPosition = [13.0827, 80.2707];

const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

function MapUpdater({ position }) {
  const map = useMap();

  useEffect(() => {
    map.flyTo(position, 17, { duration: 1.2 });
  }, [position, map]);

  return null;
}

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      onSelect({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    },
  });

  return null;
}

export default function LocationPicker({ onLocationSelect }) {
  const [position, setPosition] = useState(defaultPosition);
  const [locationError, setLocationError] = useState("");
  const [loadingAddress, setLoadingAddress] = useState(false);

  async function selectLocation(latitude, longitude) {
    const coordinates = { latitude, longitude };

    setPosition([latitude, longitude]);
    setLocationError("");

    // Save coordinates immediately.
    onLocationSelect(coordinates);

    // Convert coordinates into a readable address.
    setLoadingAddress(true);

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`,
        {
          headers: {
            "Accept-Language": "en",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Address lookup failed");
      }

      const data = await response.json();

      onLocationSelect({
        ...coordinates,
        displayName: data.display_name || "",
      });
    } catch {
      setLocationError(
        "Could not fetch the full address. You can enter it manually."
      );
    } finally {
      setLoadingAddress(false);
    }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by your browser.");
      return;
    }

    setLocationError("");

    navigator.geolocation.getCurrentPosition(
      (result) => {
        selectLocation(
          result.coords.latitude,
          result.coords.longitude
        );
      },
      () => {
        setLocationError(
          "Unable to access your current location. Allow location permission and try again."
        );
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }

  return (
    <div className="location-picker">
      <button
        type="button"
        className="button button-quiet"
        onClick={useCurrentLocation}
      >
        Use my current location
      </button>

      {loadingAddress && (
        <p>Getting your full address...</p>
      )}

      {locationError && (
        <p role="alert">{locationError}</p>
      )}

      <MapContainer
        center={defaultPosition}
        zoom={13}
        scrollWheelZoom
        style={{
          height: "350px",
          width: "100%",
          borderRadius: "12px",
          marginTop: "12px",
        }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapUpdater position={position} />

        <MapClickHandler
          onSelect={(location) =>
            selectLocation(location.latitude, location.longitude)
          }
        />

        <Marker position={position} icon={markerIcon} />
      </MapContainer>

      <small>
        Click the map or use your current location to select the exact place.
      </small>
    </div>
  );
}
