import { useEffect, useMemo, useState } from "react";
import { candidateSemanticFieldPaths } from "../../utils/websiteSemanticModules";

const clamp01 = (n) => {
  const num = Number(n);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(1, num));
};
const toHexByte = (n) =>
  Math.max(0, Math.min(255, Math.round(Number(n) || 0)))
    .toString(16)
    .padStart(2, "0");
const normalizeHexColor = (hex) => {
  if (typeof hex !== "string") return "";
  let s = hex.trim();
  if (!s) return "";
  if (!s.startsWith("#")) return s;
  let h = s.slice(1);
  if (h.length === 3) {
    h = h
      .split("")
      .map((c) => c + c)
      .join("");
  } else if (h.length === 4) {
    h = h
      .slice(0, 3)
      .split("")
      .map((c) => c + c)
      .join("");
  } else if (h.length === 8) {
    h = h.slice(0, 6);
  }
  if (h.length < 6) h = h.padEnd(6, "0");
  return `#${h.toLowerCase()}`;
};
const hexToRgba = (hex, opacity = 1) => {
  const norm = normalizeHexColor(hex);
  if (!norm || !norm.startsWith("#")) return norm || "";
  const h = norm.slice(1);
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${clamp01(opacity)})`;
};
const parseCssColor = (css, fallbackOpacity = 1) => {
  const base = { hex: "#ffffff", opacity: clamp01(fallbackOpacity) };
  if (!css || typeof css !== "string") return base;
  const str = css.trim();
  if (!str) return base;
  if (str.toLowerCase() === "transparent") {
    return { hex: "#000000", opacity: 0 };
  }
  const rgba = /^rgba?\((\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([0-9.]+))?\)$/i.exec(str);
  if (rgba) {
    const r = Number(rgba[1]);
    const g = Number(rgba[2]);
    const b = Number(rgba[3]);
    const a = rgba[4] != null ? parseFloat(rgba[4]) : base.opacity;
    return {
      hex: `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`,
      opacity: clamp01(a),
    };
  }
  if (str.startsWith("#")) {
    const raw = str.slice(1);
    let alpha = base.opacity;
    if (raw.length === 4) {
      alpha = parseInt(raw[3] + raw[3], 16) / 255;
    } else if (raw.length === 8) {
      alpha = parseInt(raw.slice(6, 8), 16) / 255;
    }
    return { hex: normalizeHexColor(str), opacity: clamp01(alpha) };
  }
  return base;
};
const parseGradient = (val) => {
  const fallback = {
    angle: 180,
    stops: [
      { color: "#000000", stop: 15, opacity: 0.35 },
      { color: "#000000", stop: 100, opacity: 0.6 },
    ],
  };
  if (!val || typeof val !== "string") return fallback;
  const match = /linear-gradient\(([^,]+),(.+)\)/i.exec(val);
  if (!match) return fallback;
  const angle = Number(String(match[1]).replace("deg", "").trim());
  const parts = match[2]
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const stops = parts.slice(0, 3).map((p, idx) => {
    const seg = p.split(/\s+/);
    const colorStr = seg[0];
    const stop = seg[1] ? Number(seg[1].replace("%", "")) : idx === 0 ? 0 : 100;
    const parsed = parseCssColor(colorStr, 0.35);
    return {
      color: parsed.hex || "#000000",
      opacity: parsed.opacity,
      stop: Number.isFinite(stop) ? stop : idx === 0 ? 0 : 100,
    };
  });
  return {
    angle: Number.isFinite(angle) ? angle : fallback.angle,
    stops: stops.length >= 2 ? stops : fallback.stops,
  };
};

export { hexToRgba, normalizeHexColor, parseCssColor };

// Stable identity keeps browser focus and local field state across page edits.
export function InspectorColumn({ render, floating = false, selectedModuleFieldPath, selectedModuleId, overlayGradientValue }) {
  useEffect(() => {
    if (!selectedModuleFieldPath) return;
    const timer = window.setTimeout(() => {
        const selector = candidateSemanticFieldPaths(selectedModuleFieldPath)
          .map(
            (fieldPath) =>
            `[data-module-field-path="${fieldPath}"], [data-module-field-path="${fieldPath}"] input, [data-module-field-path="${fieldPath}"] textarea, [data-module-field-path="${fieldPath}"] button`
          )
        .join(", ");
      const field = selector ? document.querySelector(selector) : null;
      if (field && typeof field.focus === "function") {
        field.closest("[data-module-field-path]")?.scrollIntoView({
          behavior: "smooth",
          block: "center",
        });
        field.focus();
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [selectedModuleFieldPath, selectedModuleId]);
  const themeResettableTypes = useMemo(
    () =>
      new Set([
        "videoStorySplit",
        "stats",
        "logoCarousel",
        "serviceGrid",
        "featurePillars",
        "featureStories",
        "testimonialTiles",
      ]),
    []
  );
  const [cardShadowBuilderOpen, setCardShadowBuilderOpen] = useState(false);
  const [heroShadowBuilderOpen, setHeroShadowBuilderOpen] = useState(false);
  const [overlayAngle, setOverlayAngle] = useState(180);
  const [overlayStops, setOverlayStops] = useState([
    { color: "#000000", stop: 0, opacity: 0.35 },
    { color: "#000000", stop: 100, opacity: 0.6 },
  ]);

  useEffect(() => {
    const parsed = parseGradient(overlayGradientValue);
    setOverlayAngle(parsed.angle);
    setOverlayStops(parsed.stops);
  }, [overlayGradientValue]);
  return render({
    floating, cardShadowBuilderOpen, setCardShadowBuilderOpen, heroShadowBuilderOpen,
    setHeroShadowBuilderOpen, overlayAngle, setOverlayAngle, overlayStops, setOverlayStops, themeResettableTypes,
  });
}
