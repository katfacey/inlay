# INLAY • Material Studio

Start INLAY from the desktop application or the Android launcher. Exports and project saves go to Downloads/INLAY. The app contains the offline renderer and complete board library. If WebGL 2 is unavailable the flat editor remains usable.

The default view is a black panel with reflective silver circuitry in a black studio. The bevel and floor reflections are rendered in real time. The panel has a plain dark reverse. The circuit relief is shaded from the same photo-derived vector contours using a texture up to 4096 pixels on its long edge. It is not a separately extruded 3D model.

* Drag to orbit around the panel. Right-drag, middle-drag or Shift-drag to pan. Use the wheel to zoom toward the pointer. On touch screens use one finger for orbit and two to pinch and pan.
* Front centers the panel face-on. Fit or double-click restores the opening perspective. The fullscreen button expands the viewer. Escape exits fullscreen.
* Click the face to select the uppermost unlocked tile or layer at that point. Use Edit 2D to see selection outlines and reposition artwork. Starting Freehand or resuming a draft opens the flat editor. Return to 3D Room to inspect the changes.
* Light moves the studio reflections. Roughness softens them. The Materials menu includes Silver on black. Opening an existing project respects its stored palette.
* Save view captures the current camera view as a PNG at the viewer’s pixel dimensions without controls. For a larger capture, use fullscreen. The header PNG and SVG commands export the flat design. Project JSON retains design edits. The camera and studio lighting are session controls.

## PBR texture export

Open PBR maps from the header. Select Whole panel for a flat, unlit bake of everything visible, including Freehand opacity, transforms and overlaps. Selected motif uses the upright isolated source with its current colors and seamless repeat mode on the field color. Select a map to preview and export just that PNG, or use Export 14 maps for one ZIP. Resize by longest edge, from 512 to 8192 pixels. Whole panels keep their aspect ratio. Motifs are square. For high-resolution exports allow extra time and memory. Use 2048 for a first test.

Apply or export to commit the material values, then Save project to keep them in JSON. Close discards any unapplied changes. The room's roughness slider also controls trace roughness. The studio lighting and view are excluded from the maps. The 3D view approximates relief and reflectance. Use the individual map previews to inspect the other controls.

* For a metallic workflow, use BaseColor, Metallic and Roughness. For a specular workflow, use Diffuse, Specular and Glossiness. A metallic silver plate on black will have nearly black Diffuse because the metal reflects through Specular. BaseColor is the full-color artwork.
* Read BaseColor, Diffuse and Specular as sRGB. Read all other maps as linear non-color data. Glossiness is one minus roughness. ORM packs AO into red, roughness into green and metalness into blue.
* NormalGL uses +Y tangent-space normals. NormalDX inverts green for -Y. Pick one for your shader. Bump is an alternative grayscale input. Avoid applying the same fine detail twice.
* Height, Bump and Displacement are 16-bit grayscale PNGs. Edge softness rounds the contour transitions. Relief height sets overall amplitude. Engrave reverses the relief. Bump contrast adjusts around midgray. Displacement keeps the backing at 0.5, so use a 0.5 midlevel and adjust physical scale on suitably subdivided geometry. The other PNGs are 8-bit per channel.
* Mask contains circuit coverage independent of tint. Use it to blend materials or cut out the backing. AO estimates local occlusion by sampling surrounding heights. It does not include external geometry. Radius and edge settings scale with resolution. Selected motif filtering wraps along its seamless axes. Whole panels do not wrap by default.
* The 14-map ZIP includes settings and source attribution. Values are generated from the source artwork and chosen material settings. They are not measured from the original boards.

## Start editing

Choose Edit panel in Freehand to turn the current generator output into independent layers. Each original tile retains its size, orientation, backing and colors. Start blank uses the current panel dimensions. For a worked example, use Open and choose Examples/Foundry.json.

Click a library motif to place it at center, or drag the thumbnail directly to the canvas. Check Replace selected on click to swap the artwork while keeping the layer settings. The Layers menu lists the front layer first and lets you reach obscured or locked elements. Select an element and drag it, or drag the lower-right dot to resize about the center. Shift preserves proportions. Arrow keys nudge one unit and Shift nudges ten. Enter exact sizes, positions, arbitrary angle and opacity in the left panel. Mirror X flips left to right. Mirror Y flips top to bottom. Rotate turns the artwork within its cell by 90 degrees.

Use the left controls to move layers up or down, lock or hide them, duplicate with Ctrl+D, or delete with Delete. A locked layer ignores canvas clicks. Select it in Layers to unlock it. Transparent motifs allow the artwork underneath to show. Turn on Tile backing for an opaque field. Original fourfold tiles can be changed to a single source with the Fourfold original checkbox.

## Repeats

Choose Original, X, Y or XY in Seamless repeat for an individual element in either mode. The X variant pairs a trace with its horizontal reflection. Y uses vertical reflection. XY reflects both ways. Each repeat fits the original square. X and Y compress one axis, so double the layer width for X or height for Y if you want the original trace proportions. The matching edges come from the same vector contours. At some scales raster viewers can show antialiasing at the joins.

Set Across and Down to repeat the layer along its local axes. Leave both gaps at zero for contiguous artwork. Negative gaps allow overlap. The first copy stays at the chosen coordinates. Center moves the entire array to the middle. Angle rotates the whole array. Separate copies turns it into editable layers. Copies outside the page are cropped on export. Resize the page and set grid snapping under Canvas & snapping. The limits are 24 by 24 copies per array, 2,000 layers and 12,000 instances.

Save motif SVG exports the isolated selected variant without its placement or backing. Vectors contains 150 originals plus X, Y and XY subfolders with 450 standalone variants.

## Projects

Save project writes editable JSON. Generator returns to the procedural settings and holds one Freehand draft, accessible with Resume Freehand draft. A new conversion or blank page replaces that draft. Save before starting another composition or closing the page. Undo and Redo support Ctrl+Z and Ctrl+Shift+Z. The old Backprint edition does not understand manual layers.

## Source trail

About lists all original photographs from the So Much Stuff DEC Flip-Chip collection at https://so-much-stuff.com/pdp8/flipchip/flipchip.php . It credits Joerg Hoppe of Retrocmp for many photographs. Individual authors are not consistently identified. No blanket reuse license was verified. The composition reference was https://www.wired.com/gallery/vintage-circuit-boards-art/ .

Photos.csv records original URLs and file hashes. Resize each source to the stated width and height, then crop a square using Left and Top from the upper left and Side in pixels. The offline comparison thumbnail is for inspection only. The SVG contains paths traced from contrast masks of that square. No CAD data is used. All 150 vector files are in Vectors. Examples contains matching SVG and JSON pairs.
