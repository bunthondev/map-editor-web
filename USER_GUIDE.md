# DevKH Map Editor - User Guide

A comprehensive guide for using the DevKH Map Editor web-based GIS application.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Interface Overview](#interface-overview)
3. [Working with Layers](#working-with-layers)
4. [Drawing Tools](#drawing-tools)
5. [Editing Features](#editing-features)
6. [Attribute Management](#attribute-management)
7. [Selection Tools](#selection-tools)
8. [Measurement Tools](#measurement-tools)
9. [Topology Validation](#topology-validation)
10. [Import and Export](#import-and-export)
11. [3D Mode](#3d-mode)
12. [Offline Mode](#offline-mode)
13. [Version Control](#version-control)
14. [Keyboard Shortcuts](#keyboard-shortcuts)
15. [Troubleshooting](#troubleshooting)

---

## Getting Started

### Login

1. Open your web browser and navigate to the application URL
2. Enter your credentials (username and password)
3. Click **Login**

### Your Role

The system supports three user roles:

- **Admin**: Full access to all features, user management, and system settings
- **Editor**: Can create, edit, and delete features and layers
- **Viewer**: Can view data and export, but cannot modify

---

## Interface Overview

The DevKH Map Editor interface consists of four main areas:

### 1. Left Sidebar - Layer Panel

- **Layer Tree**: View and manage all layers
- **Layer Controls**: Toggle visibility, opacity, and styling
- **Context Menu**: Right-click for layer options

### 2. Top Toolbar

- **Drawing Tools**: Point, line, polygon, and freehand tools
- **Editing Tools**: Select, modify, split, merge tools
- **Navigation**: Pan, zoom, full extent
- **View Modes**: 2D/3D toggle, measure tool

### 3. Main Canvas - Map Area

- Interactive map display
- Base map selector (top-right)
- Zoom controls (bottom-right)
- Scale bar and coordinate display (bottom-left)

### 4. Bottom Panel - Attribute Table

- Shows attributes of selected features
- Editable cells for inline editing
- Sorting, filtering, and pagination controls

---

## Working with Layers

### Creating a New Layer

1. Click the **+** button in the Layer Panel
2. Enter a **name** for your layer
3. Select the **geometry type**:
   - Point
   - LineString
   - Polygon
   - MultiPoint
   - MultiLineString
   - MultiPolygon
4. Choose **layer type**:
   - Vector (editable features)
   - WMS (Web Map Service)
   - XYZ Tiles
5. Click **Create**

### Managing Layers

#### Toggle Visibility

- Click the **eye icon** next to a layer to show/hide it
- Click the layer name to select it as the active layer

#### Rename a Layer

1. Right-click on the layer
2. Select **Rename**
3. Enter the new name
4. Press Enter

#### Delete a Layer

1. Right-click on the layer
2. Select **Delete**
3. Confirm the deletion

#### Reorder Layers

- Drag and drop layers in the layer tree
- Layers higher in the list appear on top

### Layer Groups

#### Create a Group

1. Right-click in the Layer Panel
2. Select **New Group**
3. Enter a group name

#### Add Layers to a Group

- Drag layers onto a group folder
- Groups can be nested within other groups

#### Group Controls

- Click the **arrow** to expand/collapse a group
- Toggle group visibility affects all child layers

### Layer Styling

1. Right-click on a layer and select **Style**
2. Configure the following options:
   - **Fill Color**: Choose a color for polygons
   - **Stroke Color**: Choose outline color
   - **Stroke Width**: Set outline thickness (1-10px)
   - **Opacity**: Set transparency (0-100%)
   - **Label Property**: Select attribute to display as labels
3. Click **Apply** to save changes

### Zoom to Layer

1. Right-click on a layer
2. Select **Zoom to Layer**
3. The map will pan and zoom to fit all features

---

## Drawing Tools

### Selecting the Active Layer

Before drawing, select the target layer in the Layer Panel. New features will be added to the active layer.

### Drawing Points

1. Click the **Point** tool in the toolbar
2. Click on the map where you want to place the point
3. The point is automatically saved

### Drawing Lines

1. Click the **Line** tool
2. Click on the map to start the line
3. Click to add additional vertices
4. **Double-click** or press **Enter** to finish
5. Press **Escape** to cancel

**Tips:**

- Hold **Shift** for angle snapping (15-degree increments)
- Vertices will snap to existing features when near

### Drawing Polygons

1. Click the **Polygon** tool
2. Click to place the first vertex
3. Continue clicking to add vertices
4. **Double-click** or press **Enter** to close the polygon

**Creating Holes:**

1. While drawing a polygon, right-click
2. Select **Start Hole**
3. Draw the hole boundary
4. Right-click and select **Finish Hole**
5. Continue with outer boundary or finish

### Freehand Drawing

1. Click the **Freehand** tool
2. Click and hold on the map
3. Drag to draw freely
4. Release to finish

### Snapping

Snapping automatically connects your drawing to existing features:

- **Vertex Snap**: Snaps to feature vertices (corners)
- **Edge Snap**: Snaps to edges/lines
- **Intersection Snap**: Snaps to intersection points

**Adjust Snap Tolerance:**

1. Open **Settings** from the toolbar
2. Adjust the **Snap Tolerance** slider (default: 12px)

---

## Editing Features

### Selecting Features

#### Single Select

1. Click the **Select** tool
2. Click on a feature

#### Multi-Select

- Hold **Shift** and click additional features
- Or use box selection (see below)

#### Box Selection

1. Click and drag to draw a selection box
2. Release to select all features inside

#### Attribute Query Selection

1. Click **Select by Attributes**
2. Build a query (e.g., `population > 10000`)
3. Click **Apply**

### Moving Features

1. Select the feature(s)
2. Click the **Move** tool
3. Drag the feature to a new location
4. Click to place

### Modifying Vertices

1. Select the feature
2. Click the **Edit Vertices** tool
3. **Drag** a vertex to move it
4. **Click on an edge** to add a vertex
5. **Alt+Click** (or Option+Click on Mac) on a vertex to remove it
6. Press **Enter** or click outside to finish

### Transform Operations

#### Rotate

1. Select the feature
2. Click the **Rotate** tool
3. Drag the rotation handle
4. Hold **Shift** for 15-degree snapping

#### Scale

1. Select the feature
2. Click the **Scale** tool
3. Drag the scale handles
4. Hold **Shift** to maintain aspect ratio

### Split Features

#### Split Line by Point

1. Select the line feature
2. Click **Split** tool
3. Click on the line where you want to split

#### Split by Line

1. Draw a cutting line across features
2. Click **Apply Split**
3. Features are split at intersections

### Merge/Dissolve Features

1. Select multiple features (multi-select)
2. Click **Merge** or **Dissolve**
3. Choose attributes to keep
4. Click **Confirm**

### Boolean Operations

1. Select two or more features
2. Choose an operation:
   - **Union**: Combine into one shape
   - **Intersect**: Keep only overlapping areas
   - **Difference**: Subtract one shape from another
   - **Symmetric Difference**: Keep non-overlapping areas
3. Click **Apply**

### Buffer

1. Select a feature
2. Click **Buffer** tool
3. Set the buffer distance (in meters)
4. Preview appears in real-time
5. Click **Apply** to create the buffer

### Simplify

1. Select a feature
2. Click **Simplify** tool
3. Adjust tolerance with the slider
4. Preview shows simplified geometry
5. Click **Apply**

---

## Attribute Management

### Viewing Attributes

1. Select a feature on the map
2. The Attribute Table at the bottom shows its properties
3. Click **Feature Info** popup for quick view

### Editing Attributes

1. Double-click a cell in the Attribute Table
2. Enter the new value
3. Press **Enter** or click outside to save
4. Changes are automatically saved

### Schema Management

1. Right-click on a layer and select **Edit Schema**
2. To add a column:
   - Click **Add Column**
   - Enter name and select type (string, integer, float, boolean, date, enum)
   - Click **Create**
3. To remove a column:
   - Select the column
   - Click **Remove**
   - Confirm
4. To change column type:
   - Select the column
   - Click **Change Type**
   - Select new type
   - Click **Apply**

### Sorting and Filtering

#### Sort

- Click column headers to sort ascending/descending

#### Filter

1. Click the **Filter** button
2. Enter filter criteria
3. Click **Apply**

#### Search

1. Type in the search box
2. Press Enter
3. Results are filtered in real-time

### Pagination

- Use the pagination controls at the bottom
- Adjust items per page (10, 25, 50, 100)

---

## Selection Tools

### Selection Modes

- **Single Click**: Select one feature
- **Shift+Click**: Add to selection
- **Box Select**: Drag to select multiple
- **Attribute Query**: Select by attribute values

### Selection Actions

Once features are selected, you can:

- **Edit** attributes
- **Delete** selected features
- **Export** selection
- **Zoom to** selection
- Apply **spatial operations**

### Clearing Selection

- Click the **Clear Selection** button
- Or click on an empty area of the map

---

## Measurement Tools

### Measuring Distance

1. Click the **Measure** tool
2. Select **Distance**
3. Click to start measuring
4. Click to add points along the path
5. Double-click to finish
6. Result displays in meters/kilometers

### Measuring Area

1. Click the **Measure** tool
2. Select **Area**
3. Draw a polygon
4. Double-click to finish
5. Result displays in m²/ha/km²

### Measurement Display

Measurements appear:

- In a tooltip during drawing
- In the measurement panel
- Can be copied to clipboard

---

## Topology Validation

### Running Validation

1. Right-click on a layer
2. Select **Validate**
3. System checks for:
   - Self-intersections
   - Overlaps
   - Duplicate features
   - Invalid geometries

### Viewing Errors

Errors are displayed on the map:

- **Red markers** indicate problem areas
- Click a marker to see error details

### Auto-Fixing Errors

1. After validation, click **Auto-Fix**
2. System attempts to repair geometries using PostGIS ST_MakeValid
3. Review changes before saving

### Manual Fix

1. Click on an error marker
2. Select **Edit Feature**
3. Manually correct the geometry
4. Save changes

---

## Import and Export

### Importing Data

#### GeoJSON

1. Click **Import** button
2. Select **GeoJSON**
3. Choose file or paste JSON
4. Select target layer or create new
5. Click **Import**

#### KML

1. Click **Import** button
2. Select **KML**
3. Choose .kml or .kmz file
4. Click **Import**

#### Shapefile

1. Click **Import** button
2. Select **Shapefile**
3. Upload a .zip file containing:
   - .shp (geometry)
   - .shx (index)
   - .dbf (attributes)
   - .prj (projection, optional)
4. Click **Import**

### Exporting Data

1. Right-click on a layer
2. Select **Export**
3. Choose format:
   - **GeoJSON**: Standard GIS format
   - **KML**: Google Earth format
   - **CSV**: Tabular data with WKT geometry
   - **Shapefile**: ESRI format (.zip)
4. Configure options (if any)
5. Click **Export**
6. File downloads automatically

---

## 3D Mode

### Entering 3D Mode

1. Click the **3D** button in the toolbar
2. Map switches to Cesium 3D viewer
3. Terrain and buildings are rendered in 3D

### Navigation in 3D

- **Left Click + Drag**: Rotate view
- **Right Click + Drag**: Pan
- **Scroll**: Zoom in/out
- **Middle Click + Drag**: Tilt view

### 3D Features

- Features are extruded based on attributes
- Click features to see 3D info
- Toggle terrain on/off

### Exiting 3D Mode

Click the **2D** button to return to map view.

---

## Offline Mode

### Enabling Offline Mode

1. Click **Settings** in the toolbar
2. Toggle **Offline Mode**
3. Select areas to cache
4. Click **Download**

### Working Offline

- Features are stored locally in IndexedDB
- Changes are queued for sync
- Offline indicator shows connection status

### Syncing Changes

When back online:

1. Changes automatically sync to server
2. Check **Sync Status** for progress
3. Resolve any conflicts if they occur

### Managing Offline Data

1. Go to **Settings** > **Offline Data**
2. View cached areas
3. Delete cache or update as needed

---

## Version Control

### Viewing Version History

1. Right-click on a layer
2. Select **Version History**
3. See list of all changes with timestamps

### Restoring a Version

1. Find the version you want to restore
2. Click **Restore**
3. Confirm the restoration
4. Current state becomes a new version

### Comparing Versions

1. Select two versions (hold Ctrl/Cmd)
2. Click **Compare**
3. Visual diff shows additions, deletions, and modifications

---

## Keyboard Shortcuts

### General

| Shortcut | Action          |
| -------- | --------------- |
| Ctrl + Z | Undo            |
| Ctrl + Y | Redo            |
| Ctrl + S | Save            |
| Ctrl + A | Select All      |
| Delete   | Delete Selected |
| Escape   | Cancel/Deselect |

### Navigation

| Shortcut   | Action              |
| ---------- | ------------------- |
| +          | Zoom In             |
| -          | Zoom Out            |
| Home       | Zoom to Full Extent |
| Arrow Keys | Pan Map             |

### Drawing

| Shortcut    | Action           |
| ----------- | ---------------- |
| Enter       | Finish Drawing   |
| Escape      | Cancel Drawing   |
| Shift       | Angle Snap (15°) |
| Alt + Click | Remove Vertex    |

### Selection

| Shortcut      | Action           |
| ------------- | ---------------- |
| Shift + Click | Add to Selection |
| Ctrl + Click  | Toggle Selection |
| Box Drag      | Box Selection    |

---

## Troubleshooting

### Map Not Loading

1. Check internet connection
2. Clear browser cache (Ctrl+Shift+R)
3. Check browser console for errors
4. Verify API server is running

### Features Not Saving

1. Check you're logged in
2. Verify you have edit permissions
3. Check for validation errors
4. Try saving manually (Ctrl+S)

### Slow Performance

1. Reduce number of visible layers
2. Zoom in to load fewer features
3. Enable **Lazy Loading** in settings
4. Close unused browser tabs

### Import Errors

**Shapefile Import Fails:**

- Ensure all required files are in the .zip (.shp, .shx, .dbf)
- Check file size (max 100MB)
- Verify projection file (.prj) is included

**GeoJSON Import Fails:**

- Validate GeoJSON format
- Ensure coordinates are in correct order [lon, lat]
- Check for invalid geometries

### Login Issues

1. Check credentials are correct
2. Clear browser cookies
3. Try incognito/private mode
4. Contact admin if account is locked

### 3D Mode Issues

- Ensure WebGL is enabled in browser
- Update graphics drivers
- Try reducing terrain quality in settings

### Offline Mode Issues

- Verify enough storage space
- Check IndexedDB permissions
- Re-download cache if corrupted

---

## Tips and Best Practices

### Organization

- Use descriptive layer names
- Group related layers together
- Set appropriate layer visibility by default

### Performance

- Use lazy loading for large datasets
- Limit the number of features displayed at once
- Use appropriate simplification for complex geometries

### Data Quality

- Validate topology regularly
- Use snapping to maintain connectivity
- Keep attribute data clean and consistent

### Collaboration

- Use version history to track changes
- Add clear comments when saving versions
- Export data before major changes

---

## Support

For additional help:

- Check the [FAQ](#) section
- Contact support at [support@devkh.com]
- Submit issues on [GitHub](#)

---

_Last updated: February 2026_
