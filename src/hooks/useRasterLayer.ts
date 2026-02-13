import { useEffect, useRef } from "react";
import TileLayer from "ol/layer/Tile";
import ImageLayer from "ol/layer/Image";
import TileImage from "ol/source/TileImage";
import ImageStatic from "ol/source/ImageStatic";
import type BaseLayer from "ol/layer/Base";
import { transformExtent } from "ol/proj";
import { useMapStore } from "@/stores/mapStore";
import apiClient from "@/api/client";
import type { Layer } from "@/types";

interface RasterData {
  id: number;
  name: string;
  file_path: string;
  bounds: [number, number, number, number];
  width: number;
  height: number;
  is_tiled: boolean;
  tile_path: string | null;
}

export function useRasterLayer(layer: Layer) {
  const { map } = useMapStore();
  const layerRef = useRef<BaseLayer | null>(null);

  useEffect(() => {
    if (!map) return;

    // Load raster data
    loadRasterData();

    return () => {
      if (layerRef.current) {
        map.removeLayer(layerRef.current);
        layerRef.current = null;
      }
    };
  }, [map, layer.id, layer.layer_type]);

  const loadRasterData = async () => {
    try {
      const { data } = await apiClient.get(`/layers/${layer.id}/rasters`);

      if (data.length === 0) return;

      const raster: RasterData = data[0]; // Use first raster for now

      if (raster.is_tiled && raster.tile_path) {
        // Create tiled layer
        createTiledLayer(raster);
      } else {
        // Create static image layer
        createStaticLayer(raster);
      }
    } catch (error) {
      console.error("Failed to load raster:", error);
    }
  };

  const createTiledLayer = (raster: RasterData) => {
    if (!map) return;

    const source = new TileImage({
      url: `${import.meta.env.VITE_API_URL}/rasters/${raster.id}/tiles/{z}/{x}/{y}.png`,
      tileGrid: undefined, // Use default XYZ grid
    });

    const olLayer = new TileLayer({
      source,
      visible: layer.visible,
      opacity: layer.style?.opacity ?? 1,
    });

    olLayer.set("layerId", layer.id);
    olLayer.set("isRaster", true);

    map.addLayer(olLayer);
    layerRef.current = olLayer;

    // Fit to bounds if available
    if (raster.bounds) {
      const extent = transformExtent(raster.bounds, "EPSG:4326", "EPSG:3857");
      map.getView().fit(extent, { padding: [50, 50, 50, 50] });
    }
  };

  const createStaticLayer = (raster: RasterData) => {
    if (!map) return;

    const extent = transformExtent(raster.bounds, "EPSG:4326", "EPSG:3857");

    const source = new ImageStatic({
      url: `${import.meta.env.VITE_API_URL}/rasters/${raster.id}/preview`,
      imageExtent: extent,
      projection: "EPSG:3857",
    });

    const olLayer = new ImageLayer({
      source,
      visible: layer.visible,
      opacity: layer.style?.opacity ?? 1,
    });

    olLayer.set("layerId", layer.id);
    olLayer.set("isRaster", true);

    map.addLayer(olLayer);
    layerRef.current = olLayer;

    // Fit to image extent
    map.getView().fit(extent, { padding: [50, 50, 50, 50] });
  };

  // Update visibility
  useEffect(() => {
    if (layerRef.current) {
      layerRef.current.setVisible(layer.visible);
    }
  }, [layer.visible]);

  // Update opacity
  useEffect(() => {
    if (layerRef.current && layer.style?.opacity !== undefined) {
      layerRef.current.setOpacity(layer.style.opacity);
    }
  }, [layer.style?.opacity]);

  return layerRef;
}
