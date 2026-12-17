import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] || '--candidate';
if (!['--candidate', '--production'].includes(mode)) {
  throw new Error('Usage: node scripts/build-thunderbolt.mjs [--candidate|--production]');
}

const require = createRequire(import.meta.url);
const threeEntry = require.resolve('three');
const threePackage = JSON.parse(fs.readFileSync(path.join(path.dirname(threeEntry), '..', 'package.json'), 'utf8'));
if (threePackage.version !== '0.185.1') {
  throw new Error(`Expected host Three.js 0.185.1, found ${threePackage.version}`);
}

const productionFile = path.join(root, 'src/vfx/thunderbolt-vfx/ThunderBolt.js');
const candidateFile = path.join(root, 'src/vfx/thunderbolt-vfx/ThunderBolt.candidate.js');
const outputFile = mode === '--production' ? productionFile : candidateFile;
const previousProductionBytes = fs.existsSync(productionFile) ? fs.statSync(productionFile).size : 0;

const result = await build({
  absWorkingDir: root,
  entryPoints: ['src/vfx/thunderbolt-vfx/runtime/index.js'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2022'],
  external: ['three', 'three/*'],
  minify: false,
  legalComments: 'none',
  metafile: true,
  write: false,
});

const output = result.outputFiles[0].text;
const externalImports = result.metafile.outputs[Object.keys(result.metafile.outputs)[0]].imports
  .filter(item => item.external)
  .map(item => item.path);
if (!externalImports.includes('three')) throw new Error('Candidate does not import host Three.js as an external dependency.');
if (Object.keys(result.metafile.inputs).some(input => /node_modules[\\/]three[\\/]/i.test(input))) {
  throw new Error('Candidate unexpectedly includes files from an installed Three.js package.');
}
if (/revision:\s*["']187|window\.__THREE__\s*=\s*["']187|three\.module\.js/.test(output)) {
  throw new Error('Candidate contains a marker for an embedded Three.js implementation.');
}

fs.writeFileSync(outputFile, output);
const bytes = Buffer.byteLength(output);
const compressedBytes = zlib.gzipSync(output).byteLength;
const report = {
  mode,
  output: path.relative(root, outputFile),
  hostThreeVersion: threePackage.version,
  hostThreeEntry: path.relative(root, threeEntry),
  externalImports,
  runtimeBytesBefore: previousProductionBytes,
  candidateBytes: bytes,
  candidateGzipBytes: compressedBytes,
  candidateSha256: crypto.createHash('sha256').update(output).digest('hex'),
  applicationBundleJsBytesAtBuild: fs.existsSync(path.join(root, 'dist/assets'))
    ? fs.readdirSync(path.join(root, 'dist/assets')).filter(file => file.endsWith('.js')).reduce((sum, file) => sum + fs.statSync(path.join(root, 'dist/assets', file)).size, 0)
    : null,
  inputs: Object.keys(result.metafile.inputs),
};
fs.writeFileSync(path.join(root, 'src/vfx/thunderbolt-vfx/ThunderBolt.build.json'), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
