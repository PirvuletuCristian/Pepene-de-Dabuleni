import React, { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import { Producer } from "../services/api";
import "../utils/leaflet";

interface MapControllerProps {
  selectedProducer?: Producer;
  markerRefs: React.MutableRefObject<{ [key: number]: L.Marker }>;
}

const MapController: React.FC<MapControllerProps> = ({ selectedProducer, markerRefs }) => {
  const map = useMap();

  useEffect(() => {
    if (!selectedProducer) return;

    let timer: number | undefined;

    // Open the popup once the map has finished moving, but outside Leaflet's own
    // event dispatch: a popup's _adjustPan stops the pan animation (which fires
    // "moveend"), and closing/reopening that popup at that moment leaves it
    // without a map and crashes.
    const openPopup = () => {
      timer = window.setTimeout(() => {
        const marker = markerRefs.current[selectedProducer.id];
        if (marker && !marker.isPopupOpen()) {
          marker.openPopup();
        }
      }, 0);
    };

    // Close the popup that is still open first: react-leaflet re-runs
    // popup.update() on every render while it is open, and its autoPan cancels
    // the setView animation below (see Map.tsx).
    map.closePopup();
    map.stop();
    map.once("moveend", openPopup);
    map.setView([selectedProducer.latitude, selectedProducer.longitude], 13, { animate: true });

    return () => {
      map.off("moveend", openPopup);
      window.clearTimeout(timer);
    };
  }, [selectedProducer, map, markerRefs]);

  return null;
};

interface MapClickHandlerProps {
  onMapClick: (lat: number, lng: number) => void;
}

const MapClickHandler: React.FC<MapClickHandlerProps> = ({ onMapClick }) => {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

interface AdminMapProps {
  producers: Producer[];
  selectedProducer?: Producer;
  onMapClick: (lat: number, lng: number) => void;
  onMarkerEdit: (producer: Producer) => void;
  onMarkerDelete: (producer: Producer) => void;
  canManage: (producer: Producer) => boolean;
}

const AdminMap: React.FC<AdminMapProps> = ({
  producers,
  selectedProducer,
  onMapClick,
  onMarkerEdit,
  onMarkerDelete,
  canManage,
}) => {
  const defaultCenter: [number, number] = [45.7494, 21.2272];
  const markerRefs = useRef<{ [key: number]: L.Marker }>({});

  return (
    <MapContainer
      center={defaultCenter}
      zoom={7}
      scrollWheelZoom={true}
      style={{ height: "450px", width: "100%", borderRadius: "8px", cursor: "crosshair" }}
    >
      <MapController selectedProducer={selectedProducer} markerRefs={markerRefs} />
      <MapClickHandler onMapClick={onMapClick} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {producers.map((producer) => (
        <Marker
          ref={(el) => {
            if (el) markerRefs.current[producer.id] = el;
          }}
          key={producer.id}
          position={[producer.latitude, producer.longitude]}
        >
          <Popup>
            <div style={{ minWidth: "180px" }}>
              <strong style={{ fontSize: "15px" }}>{producer.name}</strong>
              <p style={{ margin: "4px 0 8px 0", color: "#555" }}>{producer.product}</p>
              {canManage(producer) ? (
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  onClick={() => onMarkerEdit(producer)}
                  style={{
                    flex: 1,
                    padding: "5px 10px",
                    background: "#1976d2",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  Editare
                </button>
                <button
                  onClick={() => onMarkerDelete(producer)}
                  style={{
                    flex: 1,
                    padding: "5px 10px",
                    background: "#d32f2f",
                    color: "white",
                    border: "none",
                    borderRadius: "4px",
                    cursor: "pointer",
                  }}
                >
                  Ștergere
                </button>
              </div>
              ) : (
                <p style={{ margin: 0, fontSize: "12px", color: "#888" }}>
                  Adăugat de alt administrator
                </p>
              )}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
};

export default AdminMap;
