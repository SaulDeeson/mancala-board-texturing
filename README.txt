Mancala Board Texturing
by Saul Deeson

Open index.html to use the texture placer. The finished page embeds all of its
images and works locally or from static hosting. Your selected texture stays
in your browser session.

Editing the bundled sprites

1. Edit the PNG you want to change in assets/. Export from Aseprite over that
   PNG while keeping its canvas dimensions and transparency.
2. Double-click build.cmd on Windows, or run:
       node scripts/build.mjs
3. Refresh index.html to see your edit.

Rebuilding requires Node.js and uses no npm packages. Running the finished
index.html only requires a browser. Commit the rebuilt index.html along with
your editable assets when saving changes to GitHub.

Where to edit

assets/board/             Bare board, corresponding to the Bare board option.
assets/board-assembled/   Default board view with pits and stores.
assets/stake/             Balanced stake.
assets/stake-classic/     Earlier left/right stake bevel.
assets/pit/               Standalone pit.
assets/store/             Standalone store.
assets/textures/          The ten bundled wood textures.
assets/manifest.json      Names, PNG paths, sizes, palettes and default placement.

Each sprite folder contains:

fixed-base.png       Pale board face and/or the original cavity interiors.
wood-clip.png        Shape mask: opaque white where wood is allowed, clear outside.
shadows.png          Semi-transparent normal-blend shadow layer.
highlights.png       Semi-transparent normal-blend highlight layer.
warm-transition.png  Warm inner board transition; empty in other templates.

For example, edit assets/board-assembled/fixed-base.png to change the face in
the default board view. Its shadow and highlight PNGs control the lighting.
The bare and assembled board views have separate PNGs, so edit both if you
want the same face changes in both views.

The combined lighting-overlay download is generated from shadows.png,
highlights.png and warm-transition.png every time you rebuild. There is no
second combined source image to keep in sync.

Keep the canvas size and alignment of sprite layers. Wood textures can have
different tile dimensions. If you change a wood's colors, update its palette
in assets/manifest.json, or set that palette to "auto" to use the PNG's colors
(up to 256). The supplied woods retain their original ten-color palette lists.
The build reports missing files, wrong layer sizes and palette mismatches.

To check that index.html matches the current sources without changing it:
    node scripts/build.mjs --check

Editing the interface

Change src/index.template.html, then rebuild. index.html is the generated,
portable result; changes made directly to it will be replaced on the next
build. The asset marker in the source template is filled in by the build script.

Using the tool

Choose an asset and a bundled wood, or load your own image. Drag the texture,
set pixel offsets, rotate it in 90-degree steps and adjust the lighting sliders.
Export a finished PNG or just the clipped texture layer. Shape masks and
lighting overlays can also be downloaded directly from the tool.

RGBA lighting creates intermediate colors. Enable Match the texture palette
to constrain shaded wood to its palette. The fixed face and cavity interiors
keep their own colors. Use native dimensions and nearest-neighbor scaling.

Using the Aseprite templates

aseprite/ retains the six editable templates. These files are independent of
the build: export the layer you edit to the matching PNG in assets/, then run
the build to update the tool.

You can also export a clipped texture PNG from the tool and replace the
Texture (clipped) cel in a template with that image at (0,0). Keep the lighting
layers above it using Normal blending.

For placement directly inside Aseprite, the optional Refresh Wood Texture.lua
helper remains in scripts/. Copy it into File > Scripts > Open Scripts Folder,
refresh the scripts list or restart Aseprite, then run it after editing the
Texture source (edit here) cel. Keep the existing layer names and RGB mode.

Template sizes and origins

Board: 688 x 224, origin (0,0).
Stake: 16 x 48, origin (8,24).
Pit: 64 x 64, origin (32,32).
Store: 64 x 160, origin (32,80).

Repository layout

index.html               Generated standalone tool.
assets/                  Editable PNGs and their manifest.
src/index.template.html  Interface and application source.
scripts/build.mjs        Dependency-free asset embedder.
scripts/png.mjs          PNG reader/writer for combining lighting.
build.cmd                Windows rebuild shortcut.
aseprite/                Six original editable templates.
scripts/Refresh Wood Texture.lua  Optional Aseprite helper.
