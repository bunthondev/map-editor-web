declare module 'jsts' {
  namespace io {
    class GeoJSONReader {
      read(geojson: unknown): Geometry
    }
    class GeoJSONWriter {
      write(geometry: Geometry): unknown
    }
  }
  namespace operation.polygonize {
    class Polygonizer {
      add(geometry: Geometry): void
      getPolygons(): {
        iterator(): { hasNext(): boolean; next(): Geometry }
      }
    }
  }
  interface Geometry {
    getExteriorRing(): Geometry
    union(other: Geometry): Geometry
    contains(other: Geometry): boolean
    getInteriorPoint(): Geometry
  }
}
