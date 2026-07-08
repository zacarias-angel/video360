import { useState } from "react";

interface PermissionsGateProps {
  onGranted: () => void;
  onSkip: () => void;
}

export function PermissionsGate({ onGranted, onSkip }: PermissionsGateProps) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      await onGranted();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={overlayStyle}>
      <div style={cardStyle}>
        <h2 style={{ margin: "0 0 8px 0", fontSize: 22, color: "#fff" }}>
          Video 360 VR
        </h2>
        <p style={{ color: "#aaa", fontSize: 14, marginBottom: 24 }}>
          Esta app usa los sensores de tu telefono para mover la camara en el
          video 360. Se necesita acceso al giroscopio.
        </p>
        <button onClick={handleClick} disabled={loading} style={buttonStyle}>
          {loading ? "Cargando..." : "Activar sensores"}
        </button>
        <button
          onClick={onSkip}
          style={{
            ...buttonStyle,
            background: "transparent",
            border: "1px solid #444",
            marginTop: 8,
            fontSize: 13,
          }}
        >
          Continuar sin sensores
        </button>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: "fixed",
  inset: 0,
  background: "#000",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  zIndex: 200,
  fontFamily: "system-ui, sans-serif",
};

const cardStyle: React.CSSProperties = {
  textAlign: "center",
  padding: "40px 32px",
  maxWidth: 320,
};

const buttonStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "14px 40px",
  borderRadius: 12,
  border: "none",
  background: "#2ecc71",
  color: "#fff",
  fontSize: 16,
  fontWeight: 700,
  cursor: "pointer",
};
