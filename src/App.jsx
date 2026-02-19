import { useEffect, useMemo, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";

import L from "leaflet";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

import {
  FiMenu,
  FiMap,
  FiUsers,
  FiX,
  FiSearch,
  FiRefreshCw,
  FiLogOut,
} from "react-icons/fi";

/* Fix Leaflet marker icons in Vite */
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

const API_BASE = "http://localhost:3001";
const SIDEBAR_W = 260;

// Optical centering nudges (tweak if you want)
const MENU_ICON_NUDGE = { transform: "translate(1px, 1px)" };
const X_ICON_NUDGE = { transform: "translate(0px, 1px)" };

export default function App() {
  // data
  const [clients, setClients] = useState([]);
  const [selectedId, setSelectedId] = useState(null);

  // ui
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("clients"); // DEFAULT: client directory
  const [menuOpen, setMenuOpen] = useState(false);
  const [dirExpanded, setDirExpanded] = useState(false);

  // extra directory options (expanded only)
  const [sortMode, setSortMode] = useState("name_asc"); // name_asc | name_desc | lastService_desc
  const [onlyWithLastService, setOnlyWithLastService] = useState(false);

  // status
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

  // ESC closes sidebar + collapses expanded directory
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setDirExpanded(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const selectedClient = useMemo(() => {
    return clients.find((c) => c.id === selectedId) ?? null;
  }, [clients, selectedId]);

  const filteredClientsBase = useMemo(() => {
    const q = search.trim().toLowerCase();

    let list = clients;

    if (onlyWithLastService) {
      list = list.filter((c) => (c.lastService ?? "").trim().length > 0);
    }

    if (!q) return list;

    return list.filter((c) => {
      const haystack = `${c.name ?? ""} ${c.car ?? ""} ${c.lastService ?? ""}`.toLowerCase();
      return haystack.includes(q);
    });
  }, [clients, search, onlyWithLastService]);

  const filteredClients = useMemo(() => {
    const copy = [...filteredClientsBase];

    if (sortMode === "name_asc") {
      copy.sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));
    } else if (sortMode === "name_desc") {
      copy.sort((a, b) => (b.name ?? "").localeCompare(a.name ?? ""));
    } else if (sortMode === "lastService_desc") {
      copy.sort((a, b) => (b.lastService ?? "").localeCompare(a.lastService ?? ""));
    }

    return copy;
  }, [filteredClientsBase, sortMode]);

  const center = useMemo(() => {
    if (clients.length > 0) return [clients[0].lat, clients[0].lng];
    return [28.5383, -81.3792];
  }, [clients]);

  // If someone is selected, show only their pin; else show filtered pins
  const visibleClients = useMemo(() => {
    if (selectedClient) return [selectedClient];
    return filteredClients;
  }, [selectedClient, filteredClients]);

  function clearSelection() {
    setSelectedId(null);
  }

  function focusOnMap() {
    setActiveTab("map");
    setMenuOpen(false);
  }

  function goToMap() {
    setActiveTab("map");
    setDirExpanded(false);
    setMenuOpen(false);
  }

  // Clicking "Client Directory" in menu toggles expanded panel
  function toggleDirectoryExpanded() {
    setActiveTab("clients");
    setDirExpanded((v) => !v);
    setMenuOpen(false);
  }

  function expandDirectory() {
    setActiveTab("clients");
    setDirExpanded(true);
    setMenuOpen(false);
  }

  // Placeholder logout handler
  function handleLogout() {
    // Replace with your real auth logout later (clear token, navigate, etc.)
    console.log("Logout clicked");
    alert("Logout clicked (wire this to your auth later).");
    setMenuOpen(false);
  }

  const sidebarItems = [
    { key: "map", label: "Map", icon: <FiMap /> },
    { key: "clients", label: "Client Directory", icon: <FiUsers /> },
  ];

  // layout: card + button shift right when sidebar open
  const leftOffset = menuOpen ? SIDEBAR_W + 16 : 16;

  // directory panel sizing
  const cardWidth = dirExpanded ? 860 : 360;
  const cardMaxW = "calc(100vw - 32px)";
  const cardMaxH = dirExpanded ? "calc(100vh - 32px)" : undefined;

  return (
    <div style={{ height: "100vh", width: "100vw", position: "relative" }}>
      {/* MAP (full screen) */}
      <MapContainer center={center} zoom={11} style={{ height: "100%", width: "100%", zIndex: 0 }}>
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {visibleClients.map((c) => (
          <Marker
            key={c.id}
            position={[c.lat, c.lng]}
            eventHandlers={{
              click: () => {
                setSelectedId(c.id);
                setActiveTab("map");
              },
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

      {/* Backdrop (only when sidebar open) */}
      {menuOpen && <div style={backdropStyle} onClick={() => setMenuOpen(false)} />}

      {/* Sidebar */}
      <aside
        style={{
          ...sidebarStyle,
          width: SIDEBAR_W,
          transform: menuOpen ? "translateX(0)" : `translateX(-${SIDEBAR_W + 20}px)`,
        }}
      >
        <div style={sidebarHeaderStyle}>
          <div style={{ fontWeight: 900, color: "white" }}>Menu</div>
          <button type="button" onClick={() => setMenuOpen(false)} style={iconBtnStyle}>
            <FiX size={18} style={X_ICON_NUDGE} />
          </button>
        </div>

        <nav style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
          {sidebarItems.map((item) => {
            const isActive = activeTab === item.key;

            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  if (item.key === "map") goToMap();
                  if (item.key === "clients") toggleDirectoryExpanded();
                }}
                style={{
                  ...navItemStyle,
                  ...(isActive ? navItemActiveStyle : null),
                }}
              >
                <span style={{ width: 22, display: "grid", placeItems: "center" }}>{item.icon}</span>
                <span style={{ fontSize: 14, fontWeight: 800 }}>{item.label}</span>
                {item.key === "clients" && (
                  <span style={{ marginLeft: "auto", fontSize: 12, opacity: 0.75 }}>
                    {dirExpanded ? "Collapse" : "Expand"}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Spacer pushes logout row to bottom */}
        <div style={{ flex: 1 }} />

        {/* Logout row (segmented look, full width) */}
        <div style={{ padding: 12, paddingTop: 0 }}>
          <div style={segmentedShellStyle}>
            <button type="button" onClick={handleLogout} style={segmentedLogoutBtnStyle}>
              <span style={{ width: 22, display: "grid", placeItems: "center" }}>
                <FiLogOut />
              </span>
              <span style={{ fontWeight: 800, fontSize: 13 }}>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Menu button */}
      <button
        type="button"
        aria-label="Open menu"
        onClick={() => setMenuOpen(true)}
        style={{
          ...menuBtnStyle,
          left: leftOffset,
          opacity: menuOpen ? 0 : 1,
          pointerEvents: menuOpen ? "none" : "auto",
          transition: "left 180ms ease-out, opacity 120ms ease-out",
        }}
      >
        <FiMenu size={18} style={MENU_ICON_NUDGE} />
      </button>

      {/* OVERLAY CARD / PANEL */}
      <div
        style={{
          ...overlayCardStyle,
          left: leftOffset + 48,
          width: cardWidth,
          maxWidth: cardMaxW,
          maxHeight: cardMaxH,
          transition: "left 180ms ease-out, width 180ms ease-out",
          overflow: dirExpanded ? "hidden" : "visible",
        }}
      >
        {/* Header row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ fontWeight: 900, fontSize: 16 }}>
            {activeTab === "clients" ? "Client Directory" : selectedClient ? "Client" : "Map"}
            {activeTab === "clients" && dirExpanded && (
              <span style={{ marginLeft: 10, fontSize: 12, opacity: 0.75 }}>Expanded</span>
            )}
          </div>

          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={loadClients} style={miniBtnStyle} title="Refresh from database">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <FiRefreshCw />
                Refresh
              </span>
            </button>

            {selectedClient && (
              <button onClick={clearSelection} style={miniBtnStyle} title="Clear selection">
                Clear
              </button>
            )}

            {activeTab === "clients" && (
              <button type="button" style={miniBtnStyle} onClick={() => setDirExpanded((v) => !v)} title="Expand/collapse">
                {dirExpanded ? "Collapse" : "Expand"}
              </button>
            )}
          </div>
        </div>

        {/* Error / Loading */}
        {loading && <div style={{ marginTop: 10, fontSize: 13, opacity: 0.85 }}>Loading…</div>}

        {error && (
          <div style={{ marginTop: 10, fontSize: 13, color: "#ff7b7b" }}>
            {error}
            <div style={{ opacity: 0.85 }}>Backend should be running on {API_BASE}</div>
          </div>
        )}

        {/* DIRECTORY */}
        {activeTab === "clients" && (
          <>
            {/* Search row */}
            <div style={{ marginTop: 12, display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ flex: 1, position: "relative" }}>
                <FiSearch
                  style={{
                    position: "absolute",
                    left: 12,
                    top: "50%",
                    transform: "translateY(-50%)",
                    opacity: 0.75,
                  }}
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search name, car, or service…"
                  style={{ ...searchInputStyle, paddingLeft: 36 }}
                />
              </div>

              {dirExpanded && (
                <select value={sortMode} onChange={(e) => setSortMode(e.target.value)} style={selectStyle}>
                  <option value="name_asc">Name (A → Z)</option>
                  <option value="name_desc">Name (Z → A)</option>
                  <option value="lastService_desc">Last service (desc)</option>
                </select>
              )}
            </div>

            {/* Small directory: selected banner + actions */}
            {!dirExpanded && (
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                {selectedClient ? (
                  <div style={{ fontSize: 12, opacity: 0.85 }}>
                    Selected: <strong>{selectedClient.name}</strong>
                  </div>
                ) : (
                  <div style={{ fontSize: 12, opacity: 0.7 }}>Select a client to preview the pin on the map.</div>
                )}

                <div style={{ display: "flex", gap: 8 }}>
                  {selectedClient && (
                    <button type="button" style={miniBtnStyle} onClick={focusOnMap}>
                      Focus on map
                    </button>
                  )}
                  <button type="button" style={miniBtnStyle} onClick={expandDirectory}>
                    Expand
                  </button>
                </div>
              </div>
            )}

            {/* Expanded controls */}
            {dirExpanded && (
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, opacity: 0.9 }}>
                  <input
                    type="checkbox"
                    checked={onlyWithLastService}
                    onChange={(e) => setOnlyWithLastService(e.target.checked)}
                  />
                  Only clients with a last service
                </label>

                <div style={{ fontSize: 12, opacity: 0.75 }}>
                  Results: <strong>{filteredClients.length}</strong> / {clients.length}
                </div>
              </div>
            )}

            {/* Directory content */}
            {dirExpanded ? (
              <div style={expandedGridStyle}>
                <div style={expandedListBoxStyle}>
                  {filteredClients.length === 0 ? (
                    <div style={{ padding: 12, fontSize: 13, opacity: 0.85 }}>No matches.</div>
                  ) : (
                    filteredClients.slice(0, 200).map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        style={{
                          ...listItemBtnStyle,
                          background: selectedId === c.id ? "rgba(255,255,255,0.06)" : "transparent",
                        }}
                      >
                        <div style={{ fontWeight: 900, fontSize: 14 }}>{c.name}</div>
                        <div style={{ fontSize: 12, opacity: 0.85 }}>
                          {c.car || "(no car)"} • {c.lastService || "(no service)"}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div style={previewPaneStyle}>
                  {selectedClient ? (
                    <>
                      <div style={{ fontSize: 18, fontWeight: 950 }}>{selectedClient.name}</div>
                      <div style={{ marginTop: 10, fontSize: 13, opacity: 0.92, lineHeight: 1.65 }}>
                        <Row label="Age" value={selectedClient.age ?? "(blank)"} />
                        <Row label="Car" value={selectedClient.car || "(blank)"} />
                        <Row label="Last Service" value={selectedClient.lastService || "(blank)"} />
                        <Row label="Coords" value={`${selectedClient.lat}, ${selectedClient.lng}`} />
                      </div>

                      <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
                        <button type="button" style={miniBtnStyle} onClick={focusOnMap}>
                          Focus on map
                        </button>
                        <button type="button" style={miniBtnStyle} onClick={clearSelection}>
                          Clear
                        </button>
                      </div>

                      <div style={{ marginTop: 10, fontSize: 12, opacity: 0.7 }}>
                        Map updates instantly when you select someone.
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 13, opacity: 0.85 }}>
                      Select a client on the left to preview details here.
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div style={listBoxStyle}>
                  {filteredClients.length === 0 ? (
                    <div style={{ padding: 12, fontSize: 13, opacity: 0.85 }}>No matches.</div>
                  ) : (
                    filteredClients.slice(0, 25).map((c) => (
                      <button
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        style={{
                          ...listItemBtnStyle,
                          background: selectedId === c.id ? "rgba(255,255,255,0.06)" : "transparent",
                        }}
                      >
                        <div style={{ fontWeight: 900, fontSize: 14 }}>{c.name}</div>
                        <div style={{ fontSize: 12, opacity: 0.85 }}>
                          {c.car || "(no car)"} • {c.lastService || "(no service)"}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75 }}>
                  Showing <strong>{filteredClients.length}</strong> of <strong>{clients.length}</strong>
                  {filteredClients.length > 25 ? " (first 25 listed)" : ""}
                </div>
              </>
            )}
          </>
        )}

        {/* MAP tab content (minimal) */}
        {activeTab === "map" && (
          <div style={{ marginTop: 10, fontSize: 12, opacity: 0.75 }}>
            {selectedClient ? (
              <>
                Viewing <strong>{selectedClient.name}</strong>. Use the directory to change selection.
              </>
            ) : (
              <>Tip: use the directory to select a client, or click a pin.</>
            )}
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
      <div style={{ fontWeight: 800 }}>{value}</div>
    </div>
  );
}

/* ===== styles ===== */

const overlayCardStyle = {
  position: "absolute",
  top: 16,
  zIndex: 9999,
  background: "rgba(20,20,20,0.92)",
  color: "white",
  borderRadius: 16,
  padding: 14,
  boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
  backdropFilter: "blur(6px)",
  border: "1px solid rgba(255,255,255,0.10)",
};

const menuBtnStyle = {
  position: "absolute",
  top: 16,
  zIndex: 10000,
  width: 40,
  height: 40,
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.14)",
  background: "rgba(20,20,20,0.92)",
  color: "white",
  display: "grid",
  placeItems: "center",
  cursor: "pointer",
  backdropFilter: "blur(6px)",
  boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
};

const backdropStyle = {
  position: "fixed",
  inset: 0,
  background: "rgba(0,0,0,0.30)",
  zIndex: 10900,
};

const sidebarStyle = {
  position: "fixed",
  top: 0,
  left: 0,
  height: "100vh",
  zIndex: 11000,
  background: "rgba(20,20,20,0.92)",
  borderRight: "1px solid rgba(255,255,255,0.10)",
  backdropFilter: "blur(12px)",
  boxShadow: "10px 0 30px rgba(0,0,0,0.35)",
  transition: "transform 180ms ease-out",
  display: "flex",
  flexDirection: "column",
};

const sidebarHeaderStyle = {
  height: 56,
  padding: "0 12px 0 16px",
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  borderBottom: "1px solid rgba(255,255,255,0.10)",
};

const navItemStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.04)",
  color: "white",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: 10,
  textAlign: "left",
};

const navItemActiveStyle = {
  background: "rgba(255,255,255,0.10)",
  border: "1px solid rgba(255,255,255,0.18)",
};

const iconBtnStyle = {
  width: 36,
  height: 36,
  borderRadius: 10,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "transparent",
  color: "white",
  cursor: "pointer",
  display: "grid",
  placeItems: "center",
};

const searchInputStyle = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 999,
  border: "1px solid rgba(255,255,255,0.18)",
  background: "rgba(255,255,255,0.08)",
  color: "white",
  outline: "none",
};

const selectStyle = {
  padding: "10px 12px",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(255,255,255,0.08)",
  color: "white",
  outline: "none",
};

const listBoxStyle = {
  marginTop: 12,
  maxHeight: 260,
  overflow: "auto",
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
};

const listItemBtnStyle = {
  width: "100%",
  textAlign: "left",
  padding: "10px 12px",
  border: "none",
  background: "transparent",
  color: "white",
  cursor: "pointer",
  borderBottom: "1px solid rgba(255,255,255,0.08)",
};

const miniBtnStyle = {
  border: "1px solid rgba(255,255,255,0.16)",
  background: "rgba(255,255,255,0.08)",
  color: "white",
  padding: "6px 10px",
  borderRadius: 999,
  cursor: "pointer",
  fontSize: 12,
};

/* Expanded directory layout */
const expandedGridStyle = {
  marginTop: 12,
  display: "grid",
  gridTemplateColumns: "1.2fr 1fr",
  gap: 12,
  height: "calc(100vh - 170px)",
  minHeight: 420,
};

const expandedListBoxStyle = {
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
  overflow: "auto",
};

const previewPaneStyle = {
  borderRadius: 12,
  border: "1px solid rgba(255,255,255,0.10)",
  background: "rgba(255,255,255,0.04)",
  padding: 12,
  overflow: "auto",
};

/* Logout segmented row */
const segmentedShellStyle = {
  borderRadius: 14,
  border: "1px solid rgba(255,255,255,0.12)",
  background: "rgba(255,255,255,0.04)",
  overflow: "hidden",
};

const segmentedLogoutBtnStyle = {
  width: "100%",
  padding: "10px 12px",
  border: "none",
  background: "transparent",
  color: "white",
  cursor: "pointer",
  display: "flex",
  alignItems: "center",
  gap: 10,
  textAlign: "left",
};
