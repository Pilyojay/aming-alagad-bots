# The 3D look

`../stage3d.js` is built from these files. It draws the same story as `engine.js`, using the plain data that `view(seconds)` gives.

| File | What it holds |
| --- | --- |
| `engine3d.js` | People, faces, hair, clothes, hats, props, lights and camera |
| `places3d.js` | The places and the party decorations |
| `three.js` | The parts of three.js that are used |

After a change, run this here:

    npm install --no-save three@0.188.0 esbuild
    npx esbuild engine3d.js --bundle --minify --format=iife --global-name=Stage3D --outfile=../stage3d.js
    rm -rf node_modules
