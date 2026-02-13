export interface Layer {
  id: number;
  parent_id: number | null;
  name: string;
  layer_type: "vector" | "wms" | "xyz" | "group";
  source_url: string | null;
  wms_layers: string | null;
  geometry_type: "Point" | "LineString" | "Polygon" | "any";
  visible: boolean;
  sort_order: number;
  style: LayerStyle | null;
  schema: ColumnSchema[] | null;
  vector_tile_enabled?: boolean;
  min_zoom?: number | null;
  max_zoom?: number | null;
  tile_bounds?: number[] | null;
  created_at: string;
  updated_at: string;
}

export interface ColumnSchema {
  name: string;
  type: "string" | "integer" | "float" | "boolean" | "date" | "enum";
  enum_values?: string[];
}

export interface LayerStyle {
  fill_color?: string;
  stroke_color?: string;
  stroke_width?: number;
  opacity?: number;
  label_property?: string;
}

export interface GeoJSONGeometry {
  type: string;
  coordinates: number[] | number[][] | number[][][];
}

export interface GeoJSONFeature {
  type: "Feature";
  id: number;
  geometry: GeoJSONGeometry;
  properties: Record<string, unknown> & {
    _id: number;
    _layer_id: number;
  };
}

export interface GeoJSONFeatureCollection {
  type: "FeatureCollection";
  features: GeoJSONFeature[];
}

export type DrawMode =
  | "none"
  | "boxselect"
  | "point"
  | "linestring"
  | "polygon"
  | "split"
  | "hole"
  | "traceborder";
