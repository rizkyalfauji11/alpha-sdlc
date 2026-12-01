#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

const USAGE =
  'usage: check-local-deps.js <repo> [--json]\n' +
  '  Follows every dependency the repository reaches by a local path, transitively: Xcode local Swift\n' +
  '  packages (project.pbxproj), Package.swift .package(path:) and .binaryTarget(path:), go.mod replace\n' +
  '  and go.work use, package.json file:/link:, settings.gradle includeBuild and projectDir, pubspec.yaml\n' +
  '  path:, Podfile :path. Prints each one missing, the sibling clone or artifact it needs, and the\n' +
  '  bootstrapCommands recorded in docs/basics/.alpha-sdlc.json that supply them.\n' +
  '  exit 0: every local dependency is present · 1: one or more missing · 2: usage or unreadable repo\n';

const SKIPPED_DIRECTORIES = new Set([
  '.git', 'node_modules', 'Pods', '.build', 'build', 'DerivedData', '.dart_tool', 'dist', '.gradle',
  '.alpha-sdlc', '.swiftpm', 'Carthage', '.next', 'target', 'vendor', '.venv', '__pycache__',
]);
const MAX_WALK_DEPTH = 8;

const parsers = {
  'project.pbxproj': (text) => {
    const section = text.match(/\/\* Begin XCLocalSwiftPackageReference section \*\/([\s\S]*?)\/\* End XCLocalSwiftPackageReference section \*\//);
    if (!section) return [];
    const offset = text.indexOf(section[1]);
    return matchesOf(section[1], /relativePath = "?([^";]+)"?;/g).map(({ value, index }) => ({ value, index: offset + index, kind: 'swift package' }));
  },
  'Package.swift': (text) => {
    const live = withoutLineComments(text);
    return [
      ...matchesOf(live, /\.package\s*\(\s*(?:name:\s*"[^"]*"\s*,\s*)?path:\s*"([^"]+)"/g).map((match) => ({ ...match, kind: 'swift package' })),
      ...matchesOf(live, /\.binaryTarget\s*\(\s*name:\s*"[^"]*"\s*,\s*path:\s*"([^"]+)"/g).map((match) => ({ ...match, kind: 'binary artifact' })),
    ];
  },
  'go.mod': (text) => matchesOf(withoutLineComments(text), /=>\s*((?:\.{1,2}\/|\/)[^\s]+)\s*$/gm).map((match) => ({ ...match, kind: 'go module' })),
  'go.work': (text) => matchesOf(withoutLineComments(text), /^\s*(?:use\s+)?(\.{1,2}(?:\/[^\s)]*)?)\s*$/gm)
    .filter(({ value }) => value !== '.').map((match) => ({ ...match, kind: 'go module' })),
  'package.json': (text) => {
    let manifest;
    try { manifest = JSON.parse(text); } catch { return []; }
    const found = [];
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const [name, spec] of Object.entries(manifest[field] || {})) {
        const local = typeof spec === 'string' && spec.match(/^(?:file|link):(.+)$/);
        if (local) found.push({ value: local[1], index: text.indexOf(spec), kind: `npm package ${name}` });
      }
    }
    return found;
  },
  'settings.gradle': (text) => gradleIncludes(text),
  'settings.gradle.kts': (text) => gradleIncludes(text),
  'pubspec.yaml': (text) => matchesOf(text, /^\s+path:\s*['"]?([^'"\s#]+)['"]?\s*$/gm).map((match) => ({ ...match, kind: 'dart package' })),
  Podfile: (text) => matchesOf(withoutLineComments(text, '#'), /:path\s*=>\s*['"]([^'"]+)['"]/g).map((match) => ({ ...match, kind: 'pod' })),
};

function gradleIncludes(text) {
  const live = withoutLineComments(text);
  return [
    ...matchesOf(live, /includeBuild\s*\(?\s*['"]([^'"]+)['"]/g),
    ...matchesOf(live, /projectDir\s*=\s*(?:file|new File)\s*\(\s*(?:settingsDir\s*,\s*|rootDir\s*,\s*)?['"]([^'"]+)['"]/g),
  ].map((match) => ({ ...match, kind: 'gradle build' }));
}

function withoutLineComments(text, marker = '//') {
  return text.split('\n').map((line) => (line.trim().startsWith(marker) ? ' '.repeat(line.length) : line)).join('\n');
}

function matchesOf(text, pattern) {
  return [...text.matchAll(pattern)].map((match) => ({ value: match[1], index: match.index }));
}

function lineAt(text, index) {
  return text.slice(0, Math.max(index, 0)).split('\n').length;
}

function manifestsUnder(directory, depth = 0) {
  let entries;
  try { entries = fs.readdirSync(directory, { withFileTypes: true }); } catch { return []; }
  const found = [];
  for (const entry of entries) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (SKIPPED_DIRECTORIES.has(entry.name) || depth >= MAX_WALK_DEPTH) continue;
      if (entry.name.endsWith('.xcodeproj')) {
        const pbxproj = path.join(full, 'project.pbxproj');
        if (fs.existsSync(pbxproj)) found.push(pbxproj);
        continue;
      }
      if (entry.name.endsWith('.xcframework') || entry.name.endsWith('.framework')) continue;
      found.push(...manifestsUnder(full, depth + 1));
    } else if (entry.name in parsers && entry.name !== 'project.pbxproj') {
      found.push(full);
    }
  }
  return found;
}

function manifestsAtTheTopOf(directory) {
  return Object.keys(parsers).filter((name) => name !== 'project.pbxproj')
    .map((name) => path.join(directory, name)).filter((file) => fs.existsSync(file));
}

function baseOf(manifest) {
  const directory = path.dirname(manifest);
  return path.basename(manifest) === 'project.pbxproj' ? path.dirname(directory) : directory;
}

function display(repo, target) {
  const relative = path.relative(repo, target);
  return relative === '' ? '.' : relative;
}

function siblingOf(repo, target) {
  const relative = path.relative(path.dirname(repo), target);
  if (relative.startsWith('..') || path.isAbsolute(relative)) return null;
  const [first] = relative.split(path.sep);
  return first === path.basename(repo) ? null : first;
}

function artifactFolderOf(repo, target) {
  const relative = path.relative(repo, target).split(path.sep);
  const frameworkAt = relative.findIndex((part) => /\.(?:xc)?framework$/.test(part));
  const folder = frameworkAt > 1 ? relative.slice(0, frameworkAt - 1) : relative.slice(0, -1);
  return folder.join('/') || '.';
}

function checkLocalDeps(repo) {
  const root = path.resolve(repo);
  const visited = new Set();
  const missing = [];
  let present = 0;
  const queue = [root];
  while (queue.length) {
    const directory = queue.shift();
    if (visited.has(directory)) continue;
    visited.add(directory);
    const manifests = directory === root ? manifestsUnder(root) : manifestsAtTheTopOf(directory);
    for (const manifest of manifests) {
      const text = fs.readFileSync(manifest, 'utf8');
      for (const { value, index, kind } of parsers[path.basename(manifest)](text)) {
        const target = path.resolve(baseOf(manifest), value);
        const neededBy = `${display(root, manifest)}:${lineAt(text, index)}`;
        if (!fs.existsSync(target)) {
          missing.push({ path: display(root, target), kind, neededBy, sibling: siblingOf(root, target), absolute: target });
          continue;
        }
        present += 1;
        if (kind !== 'binary artifact' && fs.statSync(target).isDirectory() && !isInside(target, directory)) queue.push(target);
      }
    }
  }
  const siblings = [...new Set(missing.map((entry) => entry.sibling).filter(Boolean))];
  const artifacts = [...new Set(missing.filter((entry) => !entry.sibling && entry.kind === 'binary artifact')
    .map((entry) => artifactFolderOf(root, entry.absolute)))];
  return { present, missing: missing.map(({ absolute, ...entry }) => entry), siblings, artifacts };
}

function isInside(target, directory) {
  const relative = path.relative(directory, target);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function bootstrapCommandsOf(repo) {
  try {
    const mirror = JSON.parse(fs.readFileSync(path.join(repo, 'docs', 'basics', '.alpha-sdlc.json'), 'utf8'));
    return Array.isArray(mirror.bootstrapCommands) ? mirror.bootstrapCommands : [];
  } catch {
    return [];
  }
}

function main(argv) {
  const json = argv.includes('--json');
  const args = argv.filter((arg) => arg !== '--json');
  if (args.length !== 1) {
    process.stderr.write(USAGE);
    process.exit(2);
  }
  const repo = path.resolve(args[0]);
  if (!fs.existsSync(repo) || !fs.statSync(repo).isDirectory()) {
    process.stderr.write(`not a directory: ${args[0]}\n${USAGE}`);
    process.exit(2);
  }
  const outcome = { ...checkLocalDeps(repo), bootstrapCommands: bootstrapCommandsOf(repo) };
  if (json) {
    process.stdout.write(JSON.stringify(outcome) + '\n');
  } else if (!outcome.missing.length) {
    process.stdout.write(`ok: ${outcome.present} local dependenc${outcome.present === 1 ? 'y' : 'ies'}, every one present\n`);
  } else {
    const lines = outcome.missing.map((entry) => `missing: ${entry.path} — ${entry.kind}, needed by ${entry.neededBy}`);
    if (outcome.siblings.length) lines.push(`clones missing beside the repository: ${outcome.siblings.join(', ')}`);
    if (outcome.artifacts.length) lines.push(`artifacts not built: ${outcome.artifacts.join(', ')}`);
    if (outcome.siblings.length) {
      lines.push("a missing package's own local dependencies are unknown until it is present: run this again once it is");
    }
    lines.push(outcome.bootstrapCommands.length
      ? `lifted by bootstrapCommands: ${outcome.bootstrapCommands.join(' · ')}`
      : 'no bootstrapCommands recorded: name a command for each clone and artifact, from the CI config that makes them');
    process.stdout.write(lines.join('\n') + '\n');
  }
  process.exit(outcome.missing.length ? 1 : 0);
}

if (require.main === module) main(process.argv.slice(2));

module.exports = { checkLocalDeps, parsers };
