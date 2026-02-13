# DevKH Map Editor - Frontend

React 19 + TypeScript frontend for the DevKH Map Editor. Provides a web-based GIS map editor with advanced editing capabilities.

## Tech Stack

- **Framework**: React 19 + TypeScript
- **Build Tool**: Vite
- **Map Engine**: OpenLayers 10
- **UI Components**: shadcn/ui + Radix UI
- **State Management**: Zustand
- **Styling**: Tailwind CSS 4
- **Geometry Operations**: Turf.js, JSTS
- **3D Visualization**: Cesium

## Prerequisites

- Node.js 20+
- npm or yarn

## Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

The application will be available at `http://localhost:5173`

## Available Scripts

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Run linter
npm run lint

# Preview production build
npm run preview
```

## Project Structure

```
src/
├── api/
│   └── client.ts          # Axios API client
├── components/            # React Components
│   ├── ui/               # shadcn/ui components
│   └── ...               # Feature components
├── hooks/                # Custom React Hooks
│   ├── useAuditLogs.ts   # Audit log management
│   ├── useVersions.ts    # Version control
│   ├── useDrawing.ts     # Drawing tools
│   ├── useModify.ts      # Feature editing
│   └── ...
├── services/             # API Service Layer
│   ├── auditService.ts   # Audit API calls
│   ├── versioningService.ts  # Version API calls
│   ├── offlineService.ts # Offline sync
│   └── offlineDB.ts      # IndexedDB wrapper
├── stores/               # Zustand State Stores
├── types/                # TypeScript Types
├── utils/                # Utility Functions
└── workers/              # Web Workers

public/                   # Static Assets
```

## Environment Variables

Create a `.env` file:

```env
VITE_API_URL=http://localhost:8000/api
```

## Key Features

### Drawing Tools

- Point, LineString, Polygon drawing
- Freehand drawing
- Vertex snapping
- Angle constraints (15° with Shift key)
- Polygon holes

### Editing Tools

- Move, rotate, scale features
- Vertex editing
- Split features
- Merge/Dissolve
- Boolean operations (Union, Intersect, Difference)
- Buffer with preview
- Simplify geometries

### Layer Management

- Vector, WMS, XYZ tile layers
- Drag-and-drop reordering
- Layer groups
- Styling (colors, opacity, labels)

### Attribute Management

- Editable attribute table
- Schema management
- Sorting, filtering, pagination

### Advanced Features

- 3D visualization (Cesium)
- Offline mode (IndexedDB)
- Version control
- Audit logging
- Topology validation
- Import/Export (GeoJSON, KML, Shapefile, CSV)

## Usage

See [USER_GUIDE.md](./USER_GUIDE.md) for detailed user documentation.

## Key Hooks

### Drawing and Editing

- `useDrawing` - Drawing interactions
- `useModify` - Feature modification
- `useTransform` - Rotate and scale
- `useSplit` - Split features
- `useMerge` - Merge features
- `useBuffer` - Buffer operations
- `useSimplify` - Geometry simplification

### Selection and Measurement

- `useSelection` - Feature selection
- `useMeasure` - Distance and area measurement

### Data Management

- `useLayerSync` - Layer synchronization
- `useAuditLogs` - Audit log access
- `useVersions` - Version control

### Utilities

- `useSnap` - Snapping configuration
- `useUndoRedo` - Undo/redo functionality
- `useGeometryWorker` - Web worker for heavy operations

## Services

### auditService

API client for audit logs:

- `getLogs()` - Fetch audit logs
- `getFeatureLogs(featureId)` - Get logs for a feature
- `getLayerLogs(layerId)` - Get logs for a layer
- `getSummary()` - Get audit summary

### versioningService

API client for version control:

- `getVersions(featureId)` - Get feature versions
- `restoreVersion(versionId)` - Restore to a version
- `compareVersions(v1, v2)` - Compare two versions
- `getFeatureAtVersion(featureId, versionNumber)` - Get feature at version

### offlineService

Offline mode management:

- `syncLayer()` - Sync layer for offline use
- `queueChange()` - Queue offline changes
- `syncChanges()` - Sync pending changes

## Deployment

1. Update API URL in `.env`
2. Build: `npm run build`
3. Deploy `dist/` folder to static hosting

## Browser Support

- Chrome 90+
- Firefox 90+
- Safari 14+
- Edge 90+

WebGL required for 3D mode.

## License

This project is licensed under the MIT License.
