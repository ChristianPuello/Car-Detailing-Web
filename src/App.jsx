import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";

import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

/* Fix Leaflet marker icons in Vite */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const API_BASE = "http://localhost:3001";

export default function App() {
  const [clients, setClients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadClients() {
    try {
      setLoading(true);
      setError("");

      const res = await fetch(`${API_BASE}/clients`);
      if (!res.ok) throw new Error(`Failed to load clients (HTTP ${res.status})`);

      const data = await res.json();
      setClients(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error(e);
      setError(e?.message || "Failed to load clients");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadClients();
  }, []);

  const selectedClient = useMemo(() => {
    return clients.find((c) => c.id === selectedId) ?? null;
  }, [clients, selectedId]);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return clients;

    return clients.filter((c) => {
      const haystack = `${c.name ?? ""} ${c.car ?? ""} ${c.lastService ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [clients, search]);

  const center = useMemo(() => {
    if (clients.length > 0) return [clients[0].lat, clients[0].lng];
    return [28.5383, -81.3792]; // Orlando default
  }, [clients]);

  const visibleClients = selectedClient ? [selectedClient] : filteredClients;

  function clearSelection() {
    setSelectedId(null);
  }

  function focusClientFromList(id) {
    setSelectedId(id);
  }

  return (
    <div style={{ height: "100vh", width: "100vw", position: "relative" }}>
      {/* MAP (full screen) */}
      <MapContainer
        center={center}
        zoom={11}
        style={{ height: "100%", width: "100%", zIndex: 0 }}
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {visibleClients.map((c) => (
          <Marker
            key={c.id}
            position={[c.lat, c.lng]}
            eventHandlers={{
              click: () => setSelectedId(c.id),
            }}
          >
            <Popup>
              <strong>{c.name}</strong>
              <br />
              {c.car}
              <br />
              Last service: {c.lastService}
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* OVERLAY CARD (top-left) */}
      <div
        style={{
          position: "absolute",
          top: 16,
          left: 16,
          width: 360,
          maxWidth: "calc(100vw - 32px)",
          zIndex: 9999, // ensure above map
          background: "rgba(20,20,20,0.92)",
          color: "white",
          borderRadius: 16,
          padding: 14,
          boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
          backdropFilter: "blur(6px)",
        }}
      >
        {/* Header row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>
            {selectedClient ? "Client" : "Search Clients"}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={loadClients}
              style={miniBtnStyle}
              title="Refresh from database"
            >
              Refresh
            </button>

            {selectedClient && (
              <button
                onClick={clearSelection}
                style={miniBtnStyle}
                title="Back to search"
              >
                Back
              </button>
            )}
          </div>
        </div>

        {/* Error / Loading */}
        {loading && (
          <div style={{ marginTop: 10, fontSize: 13, opacity: 0.85 }}>
            Loading…
          </div>
        )}

        {error && (
          <div style={{ marginTop: 10, fontSize: 13, color: "#ff7b7b" }}>
            {error}
            <div style={{ opacity: 0.85 }}>
              Backend should be running on {API_BASE}
            </div>
          </div>
        )}

        {/* Search mode */}
        {!selectedClient && (
          <>
            <div style={{ marginTop: 12 }}>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, car, or service…"
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 999,
                  border: "1px solid rgba(255,255,255,0.18)",
                  background: "rgba(255,255,255,0.08)",
                  color: "white",
                  outline: "none",
                }}
              />
            </div>

            <div
              style={{
                marginTop: 12,
                maxHeight: 260,
                overflow: "auto",
                borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.10)",
              }}
            >
              {filteredClients.length === 0 ? (
                <div style={{ padding: 12, fontSize: 13, opacity: 0.85 }}>
                  No matches.
                </div>
              ) : (
                filteredClients.slice(0, 25).map((c) => (
                  <button
                    key={c.id}
                    onClick={() => focusClientFromList(c.id)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      padding: "10px 12px",
                      border: "none",
                      background: "transparent",
                      color: "white",
                      cursor: "pointer",
                      borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14 }}>{c.name}</div>
                    <div style={{ fontSize: 12, opacity: 0.85 }}>
                      {c.car || "(no car)"} • {c.lastService || "(no service)"}
                    </div>
                  </button>
                ))
              )}
            </div>

            <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75 }}>
              Showing <strong>{filteredClients.length}</strong> of{" "}
              <strong>{clients.length}</strong>
              {filteredClients.length > 25 ? " (first 25 listed)" : ""}
            </div>

            <div style={{ marginTop: 6, fontSize: 12, opacity: 0.65 }}>
              Tip: click a pin or select a name to view details.
            </div>
          </>
        )}

        {/* Selected client mode */}
        {selectedClient && (
          <div style={{ marginTop: 12, lineHeight: 1.6 }}>
            <div style={{ fontSize: 18, fontWeight: 800 }}>
              {selectedClient.name}
            </div>

            <div style={{ marginTop: 8, fontSize: 13, opacity: 0.9 }}>
              <Row label="Age" value={selectedClient.age ?? "(blank)"} />
              <Row label="Car" value={selectedClient.car || "(blank)"} />
              <Row label="Last Service" value={selectedClient.lastService || "(blank)"} />
              <Row
                label="Coords"
                value={`${selectedClient.lat}, ${selectedClient.lng}`}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div style={{ display: "flex", gap: 10 }}>
      <div style={{ width: 100, opacity: 0.75 }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{value}</div>
    </div>
  );
}

const miniBtnStyle = {
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(255,255,255,0.08)",
  color: "white",
  padding: "6px 10px",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 12,
};
