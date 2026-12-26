# Winter flight models

`jets.js` contains five independently authored CC0 aircraft assets adapted into a compact offline Three.js model pack for the winter greeting. No network requests or external decoders are required to load the geometry. All source pages identify the models as [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

| Key | Original model | Download |
| --- | --- | --- |
| wing | [Mint · Stealth Bomber Flying Wing](https://mint.gg/free-3d-models/stealth-bomber-flying-wing) | [GLB](https://mint.gg/free-3d-models/download/stealth-bomber-flying-wing.glb) |
| spectre | [Tevy · Stealth Fighter](https://tevy.dev/models/stealth-fighter) | [GLB v1 LOD1](https://tevy.dev/models/stealth-fighter/v1/lod1.glb) |
| falcon | [Mint · Modern Fighter Jet](https://mint.gg/free-3d-models/modern-fighter-jet) | [GLB](https://mint.gg/free-3d-models/download/modern-fighter-jet.glb) |
| harrier | [Mint · Vertical Takeoff Jump Jet](https://mint.gg/free-3d-models/vertical-takeoff-jump-jet) | [GLB](https://mint.gg/free-3d-models/download/vertical-takeoff-jump-jet.glb) |
| scout | [Mint · High Altitude Reconnaissance Jet](https://mint.gg/free-3d-models/high-altitude-reconnaissance-jet) | [GLB](https://mint.gg/free-3d-models/download/high-altitude-reconnaissance-jet.glb) |

For the animated formation, transforms were baked, proportions stylized, landing gear removed or faired into the airframe, and the twin-tail model symmetrized. The four Mint models retain their original diffuse textures with adjusted material gains. The Tevy mesh uses a new per-vertex finish. The offline geometry conversion used [meshoptimizer](https://github.com/zeux/meshoptimizer) for unpacking or simplification. Its executable code is not bundled.

Each jet occupies a centered bounding box, nominal length or span 1, up +Y, nose −Z. The cockpit is part of the airframe mesh. Both Jump Jet wingtip rails were moved inward by 0.009 model units to close small gaps at the tips. The identifiers and dimensions belong to this illustration. They are not intended as engineering references or exact replicas of specific aircraft.
