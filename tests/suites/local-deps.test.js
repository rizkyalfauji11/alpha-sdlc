#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { createSuite, pluginRoot } = require('../lib/harness');

const suite = createSuite('local-deps');
const { report, finish, projectFixture, sdlcProject, runScript } = suite;

const read = (...parts) => fs.readFileSync(path.join(pluginRoot, ...parts), 'utf8');
const flat = (text) => text.replace(/\s+/g, ' ');
const missingOf = (run) => JSON.parse(run.stdout).missing.map((entry) => entry.path).sort();

const PBXPROJ = (relativePath) => `// !$*UTF8*$!
{
/* Begin XCLocalSwiftPackageReference section */
		AA /* XCLocalSwiftPackageReference */ = {
			isa = XCLocalSwiftPackageReference;
			relativePath = "${relativePath}";
		};
/* End XCLocalSwiftPackageReference section */
}
`;

const SWIFT_PACKAGE = (dependencies, binaries = []) => `// swift-tools-version:5.9
import PackageDescription
let package = Package(
    name: "P",
    dependencies: [
${dependencies.map((line) => `        ${line}`).join(',\n')}
    ],
    targets: [
${binaries.map((binary) => `.binaryTarget(name: "B", path:\n            "${binary}")`).join(',\n')}
    ]
)
`;

function machine(name, { withKit = true, withFraud = false, bootstrap } = {}) {
  const parent = projectFixture(name, {
    'app/App/App.xcodeproj/project.pbxproj': PBXPROJ('../../domain/Qris'),
    'app/App/Package/Package.swift': SWIFT_PACKAGE([], ['flutter_framework/Release/Plugin.xcframework', 'flutter_framework/flutter/App.xcframework']),
    'domain/Qris/Package.swift': withKit ? SWIFT_PACKAGE(['.package(path: "../Kit")', '//        .package(path: "../Gone")']) : undefined,
    'domain/Kit/Package.swift': withKit ? SWIFT_PACKAGE(['.package(name: "Fraud", path: "../../fraud")']) : undefined,
    'domain/Kit/SampleApp/Sample.xcodeproj/project.pbxproj': withKit ? PBXPROJ('../../sample-only-sdk') : undefined,
    'fraud/Package.swift': withFraud ? SWIFT_PACKAGE([]) : undefined,
    'app/docs/basics/.alpha-sdlc.json': bootstrap ? JSON.stringify({ bootstrapCommands: bootstrap }) : undefined,
  });
  return path.join(parent, 'app');
}

{
  const fresh = machine('fresh', { withKit: false });
  fs.rmSync(path.join(path.dirname(fresh), 'domain'), { recursive: true, force: true });
  const run = runScript('check-local-deps.js', [fresh]);
  report('deps', 'a fresh machine: the Xcode local package is missing, its clone named, exit 1',
    run.exitCode === 1 && /missing: \.\.\/domain\/Qris — swift package, needed by App\/App\.xcodeproj\/project\.pbxproj:6/.test(run.stdout) &&
    /clones missing beside the repository: domain/.test(run.stdout), run.stdout + run.stderr);
  report('deps', 'binary targets not built are named once by their folder',
    /artifacts not built: App\/Package\/flutter_framework$/m.test(run.stdout), run.stdout);
  report('deps', "a missing package's own dependencies are said to be unknown until it is present",
    /unknown until it is present: run this again once it is/.test(run.stdout), run.stdout);
  report('deps', 'with no bootstrapCommands recorded it asks for a command per clone and artifact',
    /no bootstrapCommands recorded: name a command for each clone and artifact/.test(run.stdout), run.stdout);
}

{
  const three = machine('transitive');
  const run = runScript('check-local-deps.js', [three, '--json']);
  const missing = missingOf(run);
  report('deps', 'transitive: a dependency of a present sibling package is found through its Package.swift',
    run.exitCode === 1 && missing.includes('../fraud') && JSON.parse(run.stdout).siblings.includes('fraud'), run.stdout);
  report('deps', "a commented-out .package(path:) and a sibling's sample app are not dependencies",
    !missing.some((entry) => /Gone|sample-only-sdk/.test(entry)), missing);
}

{
  const ready = machine('ready', { withFraud: true });
  const frameworks = path.join(ready, 'App', 'Package', 'flutter_framework');
  fs.mkdirSync(path.join(frameworks, 'Release', 'Plugin.xcframework'), { recursive: true });
  fs.mkdirSync(path.join(frameworks, 'flutter', 'App.xcframework'), { recursive: true });
  const run = runScript('check-local-deps.js', [ready]);
  report('deps', 'every local dependency present: exit 0 with the count', run.exitCode === 0 && /^ok: 5 local dependencies, every one present$/m.test(run.stdout), run.stdout + run.stderr);
}

{
  const recorded = machine('recorded', { bootstrap: ['./scripts/bootstrap-local.sh'] });
  const run = runScript('check-local-deps.js', [recorded]);
  report('deps', 'recorded bootstrapCommands are printed as what lifts the missing lines',
    run.exitCode === 1 && /lifted by bootstrapCommands: \.\/scripts\/bootstrap-local\.sh/.test(run.stdout), run.stdout);
}

{
  const other = projectFixture('ecosystems', {
    'svc/go.mod': 'module x\n\nreplace example.com/lib => ../golib\n// replace example.com/old => ../old\n',
    'svc/web/package.json': JSON.stringify({ dependencies: { ui: 'file:../../ui-kit', react: '^18.3.1' } }),
    'svc/android/settings.gradle.kts': 'includeBuild("../../android-core")\n',
    'svc/mobile/pubspec.yaml': 'name: m\ndependencies:\n  shared:\n    path: ../../dart-shared\n',
    'svc/ios/Podfile': "pod 'Core', :path => '../../pod-core'\n# pod 'Old', :path => '../../old-pod'\n",
  });
  const run = runScript('check-local-deps.js', [path.join(other, 'svc'), '--json']);
  const missing = missingOf(run);
  report('deps', 'go.mod replace, package.json file:, settings.gradle includeBuild, pubspec path and Podfile :path are followed',
    JSON.stringify(missing) === JSON.stringify(['../android-core', '../dart-shared', '../golib', '../pod-core', '../ui-kit']), missing);
}

{
  const usage = runScript('check-local-deps.js', []);
  report('deps', 'no repository is a usage error', usage.exitCode === 2 && /usage: check-local-deps\.js/.test(usage.stderr), usage.stderr);
}

{
  const mirror = (settings) => sdlcProject(`mirror-${Math.random().toString(36).slice(2, 8)}`, { 'docs/basics/.alpha-sdlc.json': JSON.stringify(settings) });
  const base = { developmentCommands: ['make test'], developmentCommandsDecidedAt: '2026-12-01' };
  const ok = runScript('check-run-commands.js', [mirror({ ...base, bootstrapCommands: ['./scripts/bootstrap-local.sh'], bootstrapCommandsDecidedAt: '2026-12-01' })]);
  report('setup', 'bootstrapCommands with its date passes the command check',
    ok.exitCode === 0 && /ok: bootstrapCommands — 1 command\(s\) · decided 2026-12-01/.test(ok.stdout), ok.stdout);
  const bare = runScript('check-run-commands.js', [mirror({ ...base, bootstrapCommands: ['bash'], bootstrapCommandsDecidedAt: '2026-12-01' })]);
  report('setup', 'a bare tool in bootstrapCommands is refused', bare.exitCode === 1 && /refused: bootstrapCommands\[0\] "bash"/.test(bare.stdout), bare.stdout);
  const none = runScript('check-run-commands.js', [mirror(base)]);
  report('setup', 'no bootstrapCommands is allowed and said', none.exitCode === 0 && /none: bootstrapCommands — not recorded; a halt on a machine that cannot build names a command per missing clone and artifact/.test(none.stdout), none.stdout);
}

{
  const halt = flat(read('skills', 'do-grooming', 'run-halt.md'));
  const guide = flat(read('skills', 'do-development', 'development-run-schema.md'));
  const template = flat(read('skills', 'do-project-setup', 'templates', '01-overview.md'));
  report('halt', 'a machine that cannot build runs check-local-deps.js and its commands lift every line, recorded bootstrapCommands first',
    /## A machine that cannot build/.test(read('skills', 'do-grooming', 'run-halt.md')) && /scripts\/check-local-deps\.js <clone>` before it halts/.test(halt) &&
    /the repository's `bootstrapCommands`/.test(halt), 'run-halt.md → A machine that cannot build');
  report('halt', 'without a recipe every clone the CI config makes is named, not only those printed',
    /Every clone the CI config makes beside the repository is named, not only those printed/.test(halt), 'run-halt.md');
  report('halt', 'only a password or an account is the member\'s; never "by hand"',
    /Only a step that needs a password \(`sudo`\) or a person's account is asked of the member/.test(halt) && /never says \*by hand\*/.test(halt), 'run-halt.md');
  report('halt', 'a session starting on a halt with commands checks the cause first: gone, it lifts without running them',
    /A halt with `commands` checks its cause first/.test(halt) && /the halt is lifted \(step 4\) and its commands are not run/.test(halt) &&
    /Still there, it runs them, in order/.test(halt) && /then checks the cause again/.test(halt), 'run-halt.md → A session that starts on a halt');
  report('halt', "development's A halt points a build that lacks a local package at the section",
    /a build that lacks a local package, an artifact not in git or a toolchain is `\.\.\/do-grooming\/run-halt\.md` → \*A machine that cannot build\*/.test(guide), 'development-run-schema.md → A halt');
  report('setup', 'setup decides bootstrap-commands at its own gate, recorded with its date, allowing nothing by itself',
    /key `bootstrap-commands`, written as `bootstrapCommands` with `bootstrapCommandsDecidedAt`/.test(template) && /Recording them allows nothing/.test(template) &&
    /\| \*\*Bootstrap commands\*\* \|/.test(template), 'templates/01-overview.md');
  report('setup', 'refresh decides a mirror without bootstrapCommands',
    /or without `bootstrapCommands`: decide it at its own gate/.test(flat(read('skills', 'do-project-setup', 'refresh.md'))), 'refresh.md');
}

finish();
