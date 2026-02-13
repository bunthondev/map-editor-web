import { Style, Fill, Stroke, Circle as CircleStyle, Text } from "ol/style";
import type { FeatureLike } from "ol/Feature";
import type { LayerStyle } from "@/types";

export function getLayerStyle(
  style: LayerStyle | null,
): Style | ((feature: FeatureLike) => Style) {
  const s = style ?? {};
  const labelProp = s.label_property;

  const baseStyle = new Style({
    fill: new Fill({ color: s.fill_color ?? "rgba(59, 130, 246, 0.2)" }),
    stroke: new Stroke({
      color: s.stroke_color ?? "#3b82f6",
      width: s.stroke_width ?? 2,
    }),
    image: new CircleStyle({
      radius: 6,
      fill: new Fill({ color: s.fill_color ?? "#3b82f6" }),
      stroke: new Stroke({ color: "#ffffff", width: 2 }),
    }),
  });

  if (!labelProp) return baseStyle;

  // Return a style function that adds text labels
  return (feature: FeatureLike) => {
    const value = feature.get(labelProp);
    const label = value != null ? String(value) : "";

    return new Style({
      fill: new Fill({ color: s.fill_color ?? "rgba(59, 130, 246, 0.2)" }),
      stroke: new Stroke({
        color: s.stroke_color ?? "#3b82f6",
        width: s.stroke_width ?? 2,
      }),
      image: new CircleStyle({
        radius: 6,
        fill: new Fill({ color: s.fill_color ?? "#3b82f6" }),
        stroke: new Stroke({ color: "#ffffff", width: 2 }),
      }),
      text: label
        ? new Text({
            text: label,
            font: "12px sans-serif",
            fill: new Fill({ color: "#333" }),
            stroke: new Stroke({ color: "#fff", width: 3 }),
            offsetY: -14,
            overflow: true,
          })
        : undefined,
    });
  };
}

export function getHighlightStyle(): Style {
  return new Style({
    fill: new Fill({ color: "rgba(255, 200, 0, 0.3)" }),
    stroke: new Stroke({ color: "#f59e0b", width: 3 }),
    image: new CircleStyle({
      radius: 8,
      fill: new Fill({ color: "#f59e0b" }),
      stroke: new Stroke({ color: "#ffffff", width: 2 }),
    }),
  });
}

// Create a style function that checks if feature is selected
export function createSelectionStyle(
  layerStyle: LayerStyle | null,
  isSelected: (featureId: number) => boolean,
): Style | ((feature: FeatureLike) => Style) {
  const baseStyle = getLayerStyle(layerStyle);

  return (feature: FeatureLike) => {
    const featureId = feature.get("_id") as number;

    if (featureId && isSelected(featureId)) {
      // Get base style
      const base = baseStyle instanceof Style ? baseStyle : baseStyle(feature);
      const s = layerStyle ?? {};

      return new Style({
        fill: new Fill({ color: "rgba(255, 200, 0, 0.4)" }),
        stroke: new Stroke({
          color: "#f59e0b",
          width: (s.stroke_width ?? 2) + 2,
        }),
        image: new CircleStyle({
          radius: 8,
          fill: new Fill({ color: "#f59e0b" }),
          stroke: new Stroke({ color: "#ffffff", width: 2 }),
        }),
        text: base.getText() ?? undefined,
      });
    }

    return baseStyle instanceof Style ? baseStyle : baseStyle(feature);
  };
}
