import * as turf from '@turf/turf'
import jsts from 'jsts'

type GeoJSONGeom = GeoJSON.Geometry
type GeoJSONFeatureObj = GeoJSON.Feature

/**
 * Split a polygon by a line using JSTS Polygonizer.
 * Returns an array of polygon GeoJSON geometries.
 */
export function splitPolygon(
  polygonGeom: GeoJSONGeom,
  splitLineGeom: GeoJSONGeom,
): GeoJSONGeom[] {
  const reader = new jsts.io.GeoJSONReader()
  const writer = new jsts.io.GeoJSONWriter()

  const polygon = reader.read(polygonGeom)
  const splitLine = reader.read(splitLineGeom)

  // Get the polygon boundary and union it with the split line
  const boundary = polygon.getExteriorRing()
  const unionLine = boundary.union(splitLine)

  // Polygonize the result
  const polygonizer = new jsts.operation.polygonize.Polygonizer()
  polygonizer.add(unionLine)

  const polygons = polygonizer.getPolygons()
  const results: GeoJSONGeom[] = []

  for (let i = polygons.iterator(); i.hasNext(); ) {
    const poly = i.next()
    // Only keep polygons that are within the original polygon
    // Use a point-in-polygon test with the centroid
    if (polygon.contains(poly.getInteriorPoint())) {
      results.push(writer.write(poly) as GeoJSONGeom)
    }
  }

  return results.length > 0 ? results : [polygonGeom]
}

/**
 * Split a line by another line using Turf.js.
 * Returns an array of line GeoJSON geometries.
 */
export function splitLine(
  lineGeom: GeoJSONGeom,
  splitterGeom: GeoJSONGeom,
): GeoJSONGeom[] {
  const lineFeature = turf.feature(lineGeom as GeoJSON.LineString)
  const splitterFeature = turf.feature(splitterGeom as GeoJSON.LineString)

  const result = turf.lineSplit(lineFeature, splitterFeature)

  if (result.features.length > 1) {
    return result.features.map((f) => f.geometry)
  }

  return [lineGeom]
}

/**
 * Merge multiple feature geometries into one using Turf.js union.
 * Works for polygons. For lines, concatenates coordinates.
 */
export function mergeGeometries(geometries: GeoJSONGeom[]): GeoJSONGeom | null {
  if (geometries.length === 0) return null
  if (geometries.length === 1) return geometries[0]

  const firstType = geometries[0].type

  // For polygons: use turf.union
  if (firstType === 'Polygon' || firstType === 'MultiPolygon') {
    const features = geometries.map((g) =>
      turf.feature(g as GeoJSON.Polygon | GeoJSON.MultiPolygon),
    )
    let merged: GeoJSONFeatureObj = features[0]
    for (let i = 1; i < features.length; i++) {
      const fc = turf.featureCollection([merged, features[i]]) as unknown as GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon>
      const result = turf.union(fc)
      if (result) merged = result
    }
    return merged.geometry
  }

  // For lines: combine into MultiLineString
  if (firstType === 'LineString' || firstType === 'MultiLineString') {
    const coords: number[][][] = []
    for (const g of geometries) {
      if (g.type === 'LineString') {
        coords.push((g as GeoJSON.LineString).coordinates)
      } else if (g.type === 'MultiLineString') {
        coords.push(...(g as GeoJSON.MultiLineString).coordinates)
      }
    }
    return { type: 'MultiLineString', coordinates: coords }
  }

  // For points: combine into MultiPoint
  if (firstType === 'Point' || firstType === 'MultiPoint') {
    const coords: number[][] = []
    for (const g of geometries) {
      if (g.type === 'Point') {
        coords.push((g as GeoJSON.Point).coordinates)
      } else if (g.type === 'MultiPoint') {
        coords.push(...(g as GeoJSON.MultiPoint).coordinates)
      }
    }
    return { type: 'MultiPoint', coordinates: coords }
  }

  return null
}

/**
 * Split a geometry (polygon or line) by a line.
 * Dispatches to the correct algorithm based on geometry type.
 */
export function splitGeometry(
  targetGeom: GeoJSONGeom,
  splitLineGeom: GeoJSONGeom,
): GeoJSONGeom[] {
  if (targetGeom.type === 'Polygon' || targetGeom.type === 'MultiPolygon') {
    if (targetGeom.type === 'MultiPolygon') {
      // Split each polygon individually
      const results: GeoJSONGeom[] = []
      for (const coords of (targetGeom as GeoJSON.MultiPolygon).coordinates) {
        const singlePoly: GeoJSON.Polygon = { type: 'Polygon', coordinates: coords }
        results.push(...splitPolygon(singlePoly, splitLineGeom))
      }
      return results
    }
    return splitPolygon(targetGeom, splitLineGeom)
  }

  if (targetGeom.type === 'LineString') {
    return splitLine(targetGeom, splitLineGeom)
  }

  // Can't split points
  return [targetGeom]
}
