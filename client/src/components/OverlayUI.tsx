import { useState, useEffect, useRef } from "react";

export function OverlayUI() {
  const [visible, setVisible] = useState(true);
  const timerRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    const show = () => {
      setVisible(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setVisible(false), 3000);
    };

    window.addEventListener("click", show);
    window.addEventListener("touchstart", show);
    return () => {
      window.removeEventListener("click", show);
      window.removeEventListener("touchstart", show);
    };
  }, []);

  if (!visible) return null;

  return (
    <div style={containerStyle}>
      <span style={textStyle}>Toca para mostrar controles</span>
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  position: "absolute",
  bottom: 20,
  left: "50%",
  transform: "translateX(-50%)",
  background: "rgba(0,0,0,0.5)",
  padding: "8px 16px",
  borderRadius: 20,
  zIndex: 10,
  fontFamily: "system-ui, sans-serif",
  pointerEvents: "none",
};

const textStyle: React.CSSProperties = {
  color: "rgba(255,255,255,0.7)",
  fontSize: 12,
};
