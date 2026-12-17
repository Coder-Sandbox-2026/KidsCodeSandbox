# VFX package integration

- Kids Coding owns the `three` dependency and version. Production VFX modules import from the host package with `import * as THREE from 'three'` (or re-export it through a local adapter).
- Production VFX output must leave `three` external so the application build supplies the single runtime. Do not add a CDN import or bundle a second copy.
- Standalone development previews may define their own Three.js dependency and renderer setup, kept outside the production export.
- Export only production runtime code and textures used by that runtime. Keep editor tools, previews, diagnostics, and unused textures out of production packages.
- Package builds should check both the emitted module's Three.js import and the production artifact for a bundled Three.js implementation. A warning-string search alone is insufficient; inspect bundle composition or compare against a known externalized build budget.
