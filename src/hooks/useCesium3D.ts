import { useEffect, useRef, useState } from "react";
import * as Cesium from "cesium";
import "cesium/Build/Cesium/Widgets/widgets.css";
import { useMapStore } from "@/stores/mapStore";
import { useLayerStore } from "@/stores/layerStore";
import { useSelectionStore } from "@/stores/selectionStore";
import type { Layer } from "@/types";

// Cesium ion token
Cesium.Ion.defaultAccessToken = import.meta.env.VITE_CESIUM_TOKEN || "";

interface CesiumFeature {
  id: string;
  layerId: number;
  featureId: number;
  entity: Cesium.Entity;
}

export function useCesium3D() {
  const { map, setMap3D } = useMapStore();
  const { layers } = useLayerStore();
  const { selectedFeatureIds, selectFeature, deselectFeature } =
    useSelectionStore();

  const cesiumContainerRef = useRef<HTMLDivElement | null>(null);
  const viewerRef = useRef<Cesium.Viewer | null>(null);
  const entitiesRef = useRef<Map<number, CesiumFeature[]>>(new Map());
  const [isInitialized, setIsInitialized] = useState(false);

  // Initialize Cesium viewer
  const init3D = async (container: HTMLDivElement) => {
    if (viewerRef.current) return;

    cesiumContainerRef.current = container;

    // Create terrain provider
    const terrainProvider = await Cesium.createWorldTerrainAsync();

    const viewer = new Cesium.Viewer(container, {
      terrainProvider,
      sceneMode: Cesium.SceneMode.SCENE3D,
      baseLayerPicker: true,
      geocoder: true,
      homeButton: true,
      navigationHelpButton: true,
      animation: false,
      timeline: false,
      fullscreenButton: false,
    });

    // Enable lighting based on sun position
    viewer.scene.globe.enableLighting = true;

    // Enable shadows
    viewer.shadows = true;

    // Add click handler for feature selection
    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    handler.setInputAction(
      (click: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        const pickedObject = viewer.scene.pick(click.position);

        if (Cesium.defined(pickedObject) && pickedObject.id) {
          const entity = pickedObject.id as Cesium.Entity;
          const featureId = entity.properties?.featureId?.getValue();
          if (featureId) {
            if (selectedFeatureIds.has(featureId)) {
              deselectFeature(featureId);
            } else {
              selectFeature(featureId, true);
            }
          }
        }
      },
      Cesium.ScreenSpaceEventType.LEFT_CLICK,
    );

    viewerRef.current = viewer;
    setIsInitialized(true);
    setMap3D(true);

    // Load layers
    loadLayersTo3D();
  };

  // Destroy 3D viewer
  const destroy3D = () => {
    if (viewerRef.current) {
      viewerRef.current.destroy();
      viewerRef.current = null;
      entitiesRef.current.clear();
      setIsInitialized(false);
      setMap3D(false);
    }
  };

  // Load OpenLayers layers to Cesium
  const loadLayersTo3D = () => {
    if (!viewerRef.current) return;

    // Clear existing entities
    entitiesRef.current.forEach((features) => {
      features.forEach((f) => {
        viewerRef.current?.entities.remove(f.entity);
      });
    });
    entitiesRef.current.clear();

    // Load visible vector layers
    layers.forEach((layer) => {
      if (layer.layer_type === "vector" && layer.visible) {
        loadLayerTo3D(layer);
      }
    });
  };

  // Load a single layer to 3D
  const loadLayerTo3D = async (layer: Layer) => {
    if (!viewerRef.current || !map) return;

    // Find OL layer
    const olLayers = map.getLayers().getArray();
    const olLayer = olLayers.find((l) => {
      const layerId = l.get("layerId");
      return layerId === layer.id;
    });

    if (!olLayer) return;

    // Get source and features
    const source = (
      olLayer as { getSource?: () => { getFeatures: () => unknown[] } }
    ).getSource?.();
    if (!source) return;

    const features = source.getFeatures() as Array<{
      get: (key: string) => unknown;
      getGeometry: () => {
        getType: () => string;
        getCoordinates: () => number[] | number[][] | number[][][];
      } | null;
    }>;

    const cesiumFeatures: CesiumFeature[] = [];

    features.forEach((feature) => {
      const featureId = feature.get("_id") as number;
      const geometry = feature.getGeometry();
      if (!geometry) return;

      const type = geometry.getType();
      const coords = geometry.getCoordinates();

      let entity: Cesium.Entity | undefined;

      if (type === "Point") {
        const [lon, lat] = coords as number[];
        entity = viewerRef.current!.entities.add({
          position: Cesium.Cartesian3.fromDegrees(lon, lat),
          point: {
            pixelSize: 10,
            color: new Cesium.ConstantProperty(Cesium.Color.BLUE),
            outlineColor: new Cesium.ConstantProperty(Cesium.Color.WHITE),
            outlineWidth: new Cesium.ConstantProperty(2),
          },
          properties: {
            featureId: new Cesium.ConstantProperty(featureId),
            layerId: new Cesium.ConstantProperty(layer.id),
          },
        });
      } else if (type === "Polygon") {
        const rings = coords as number[][][];
        const hierarchy = rings.map((ring) =>
          ring.map(([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat)),
        );

        entity = viewerRef.current!.entities.add({
          polygon: {
            hierarchy: new Cesium.PolygonHierarchy(
              hierarchy[0],
              hierarchy.slice(1).map((h) => new Cesium.PolygonHierarchy(h)),
            ),
            material: new Cesium.ColorMaterialProperty(
              Cesium.Color.fromCssColorString("#3388ff").withAlpha(0.6),
            ),
            outline: new Cesium.ConstantProperty(true),
            outlineColor: new Cesium.ConstantProperty(Cesium.Color.WHITE),
            outlineWidth: new Cesium.ConstantProperty(1),
            perPositionHeight: new Cesium.ConstantProperty(true),
          },
          properties: {
            featureId: new Cesium.ConstantProperty(featureId),
            layerId: new Cesium.ConstantProperty(layer.id),
          },
        });
      } else if (type === "LineString") {
        const lineCoords = coords as number[][];
        const positions = lineCoords.map(([lon, lat]) =>
          Cesium.Cartesian3.fromDegrees(lon, lat),
        );

        entity = viewerRef.current!.entities.add({
          polyline: {
            positions: new Cesium.ConstantProperty(positions),
            width: new Cesium.ConstantProperty(2),
            material: new Cesium.ColorMaterialProperty(Cesium.Color.WHITE),
          },
          properties: {
            featureId: new Cesium.ConstantProperty(featureId),
            layerId: new Cesium.ConstantProperty(layer.id),
          },
        });
      }

      if (entity) {
        cesiumFeatures.push({
          id: `${layer.id}_${featureId}`,
          layerId: layer.id,
          featureId,
          entity,
        });
      }
    });

    entitiesRef.current.set(layer.id, cesiumFeatures);
  };

  // Update selection highlighting
  useEffect(() => {
    if (!viewerRef.current) return;

    entitiesRef.current.forEach((features) => {
      features.forEach((f) => {
        const isSelected = selectedFeatureIds.has(f.featureId);
        const entity = f.entity;

        if (entity.point) {
          entity.point.color = new Cesium.ConstantProperty(
            isSelected ? Cesium.Color.YELLOW : Cesium.Color.BLUE,
          );
        } else if (entity.polygon) {
          entity.polygon.outlineColor = new Cesium.ConstantProperty(
            isSelected ? Cesium.Color.YELLOW : Cesium.Color.WHITE,
          );
          entity.polygon.outlineWidth = new Cesium.ConstantProperty(
            isSelected ? 3 : 1,
          );
        } else if (entity.polyline) {
          entity.polyline.material = new Cesium.ColorMaterialProperty(
            isSelected ? Cesium.Color.YELLOW : Cesium.Color.WHITE,
          );
          entity.polyline.width = new Cesium.ConstantProperty(
            isSelected ? 4 : 2,
          );
        }
      });
    });
  }, [selectedFeatureIds]);

  // Watch for layer changes
  useEffect(() => {
    if (isInitialized) {
      loadLayersTo3D();
    }
  }, [layers, isInitialized]);

  return {
    init3D,
    destroy3D,
    viewer: viewerRef.current,
    isInitialized,
    flyTo: (lon: number, lat: number, height = 1000) => {
      viewerRef.current?.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(lon, lat, height),
        duration: 2,
      });
    },
    flyToFeature: (feature: {
      geometry: { coordinates: number[] | number[][] | number[][][] };
    }) => {
      if (!viewerRef.current) return;

      const coords = feature.geometry.coordinates;
      let center: [number, number];

      if (Array.isArray(coords[0])) {
        if (Array.isArray((coords as number[][][])[0][0])) {
          // Polygon
          const ring = (coords as number[][][])[0];
          const lons = ring.map((c) => c[0]);
          const lats = ring.map((c) => c[1]);
          center = [
            lons.reduce((a, b) => a + b) / lons.length,
            lats.reduce((a, b) => a + b) / lats.length,
          ];
        } else {
          // LineString
          const line = coords as number[][];
          const mid = Math.floor(line.length / 2);
          center = [line[mid][0], line[mid][1]];
        }
      } else {
        // Point
        center = coords as [number, number];
      }

      viewerRef.current.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(center[0], center[1], 1000),
        duration: 2,
      });
    },
  };
}
