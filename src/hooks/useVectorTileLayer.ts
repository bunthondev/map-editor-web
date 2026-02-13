import { useEffect, useRef } from "react";
import VectorTileLayer from "ol/layer/VectorTile";
import VectorTileSource from "ol/source/VectorTile";
import MVT from "ol/format/MVT";
import { useMapStore } from "@/stores/mapStore";
import apiClient from "@/api/client";
import { Style, Fill, Stroke, Circle as CircleStyle } from "ol/style";
import type { Layer } from "@/types";

const defaultStyle = new Style({
  fill: new Fill({ color: "rgba(255, 255, 255, 0.6)" }),
  stroke: new Stroke({ color: "#319FD3", width: 1 }),
  image: new CircleStyle({
    radius: 5,
    fill: new Fill({ color: "#319FD3" }),
    stroke: new Stroke({ color: "#fff", width: 2 }),
  }),
});

export function useVectorTileLayer(layer: Layer) {
  const { map } = useMapStore();
  const layerRef = useRef<VectorTileLayer | null>(null);

  useEffect(() => {
    if (!map || !layer.vector_tile_enabled) return;

    // Remove existing layer if any
    if (layerRef.current) {
      map.removeLayer(layerRef.current);
    }

    // Create vector tile source
    const source = new VectorTileSource({
      format: new MVT(),
      url: `${import.meta.env.VITE_API_URL}/layers/${layer.id}/tiles/{z}/{x}/{y}.mvt`,
      attributions: "Web GIS Editor",
    });

    // Create vector tile layer
    const vtLayer = new VectorTileLayer({
      source,
      style: defaultStyle,
      visible: layer.visible,
      renderMode: "hybrid",
    });

    vtLayer.set("layerId", layer.id);
    vtLayer.set("isVectorTile", true);

    map.addLayer(vtLayer);
    layerRef.current = vtLayer;

    return () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current);
        layerRef.current = null;
      }
    };
  }, [map, layer.id, layer.vector_tile_enabled, layer.visible]);

  // Update visibility
  useEffect(() => {
    if (layerRef.current) {
      layerRef.current.setVisible(layer.visible);
    }
  }, [layer.visible]);

  return layerRef;
}

export async function enableVectorTiles(layerId: number): Promise<void> {
  await apiClient.post(`/layers/${layerId}/tiles/enable`);
}

export async function disableVectorTiles(layerId: number): Promise<void> {
  await apiClient.post(`/layers/${layerId}/tiles/disable`);
}

export async function getTileMetadata(layerId: number) {
  const { data } = await apiClient.get(`/layers/${layerId}/tiles/metadata`);
  return data;
}
