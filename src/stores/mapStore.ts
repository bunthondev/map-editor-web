import { create } from "zustand";
import type OlMap from "ol/Map";

export type BaseMapId = "osm" | "satellite";

interface MapState {
  map: OlMap | null;
  baseMapId: BaseMapId;
  mouseCoordinate: [number, number] | null;
  is3D: boolean;
  setMap: (map: OlMap) => void;
  setBaseMap: (id: BaseMapId) => void;
  setMouseCoordinate: (coord: [number, number] | null) => void;
  setMap3D: (is3D: boolean) => void;
}

export const useMapStore = create<MapState>((set) => ({
  map: null,
  baseMapId: "osm",
  mouseCoordinate: null,
  is3D: false,
  setMap: (map) => set({ map }),
  setBaseMap: (baseMapId) => set({ baseMapId }),
  setMouseCoordinate: (mouseCoordinate) => set({ mouseCoordinate }),
  setMap3D: (is3D) => set({ is3D }),
}));
