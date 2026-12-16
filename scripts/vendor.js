// Regenerates the self-hosted browser vendor files in public/ from node_modules.
// Run after upgrading three.js or the font packages: node scripts/vendor.js
import { build } from "esbuild";
import { copyFile } from "node:fs/promises";
// Only the names public/platter.js uses are exported, so esbuild can drop the rest of three.
// Add a name here when the platter starts using another three.js class.
const entry = `export {
  ACESFilmicToneMapping, AdditiveBlending, Box3, BoxGeometry, BufferAttribute,
  BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color,
  CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight,
  IcosahedronGeometry, InstancedMesh, LatheGeometry, MathUtils, Mesh,
  MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Object3D,
  PCFShadowMap, PerspectiveCamera, PMREMGenerator, Points, PointsMaterial,
  RepeatWrapping, RingGeometry, Scene, Shape, ShapeGeometry, SphereGeometry,
  SRGBColorSpace, Timer, TorusGeometry, TorusKnotGeometry, TubeGeometry,
  Vector2, Vector3, WebGLRenderer
} from "three";
export { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
export { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";`;
await build({
  stdin: { contents: entry, resolveDir: process.cwd() },
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2020",
  outfile: "public/vendor/three.js",
  legalComments: "eof",
});
for (const [pkg, file, out] of [
  ["cormorant-garamond", "cormorant-garamond-latin-wght-normal", "cormorant.woff2"],
  ["cormorant-garamond", "cormorant-garamond-latin-wght-italic", "cormorant-italic.woff2"],
  ["manrope", "manrope-latin-wght-normal", "manrope.woff2"],
])
  await copyFile(
    `node_modules/@fontsource-variable/${pkg}/files/${file}.woff2`,
    "public/fonts/" + out,
  );
console.log("vendor files written");
