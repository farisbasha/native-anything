import { ev, sh } from '../lib.js';
import type { DetectorMatch } from '../types.js';
import type { DirView } from '../view.js';

/** Shared by the SwiftUI and UIKit detectors. Internal. */
export function xcodeProject(v: DirView): string | undefined {
  return v.list().find((e) => e.dir && /\.xcodeproj$/.test(e.name))?.name;
}

export function swiftFiles(v: DirView): string[] {
  return v
    .find(['.swift'], { limit: 300, maxDepth: 6 })
    .filter((f) => !/(^|\/)(Tests?|UITests|\w+Tests)\//.test(f));
}

export function appleMatch(v: DirView, ui: 'swiftui' | 'uikit', entry: string): DetectorMatch {
  const proj = xcodeProject(v);
  const pbx = proj ? (v.text(`${proj}/project.pbxproj`) ?? '') : '';
  const target = /IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);/.exec(pbx)?.[1];
  const scheme = proj?.replace(/\.xcodeproj$/, '') ?? 'App';
  const ws = v.list().find((e) => e.dir && /\.xcworkspace$/.test(e.name))?.name;
  const projArg = ws ? `-workspace ${sh(ws)}` : proj ? `-project ${sh(proj)}` : '';
  const all = swiftFiles(v)
    .map((f) => v.text(f) ?? '')
    .join('\n');
  const engines = /import (GRDB|SQLite)\b/.test(all) ? ['sqlite'] : [];
  const orm = /import SwiftData\b/.test(all)
    ? 'SwiftData'
    : /import CoreData\b/.test(all)
      ? 'Core Data'
      : /import RealmSwift\b/.test(all)
        ? 'Realm'
        : undefined;
  const auth = [
    ...(/import FirebaseAuth\b/.test(all) ? ['firebase'] : []),
    ...(/import AuthenticationServices\b/.test(all) ? ['sign-in-with-apple'] : []),
  ];
  const nav =
    ui === 'swiftui'
      ? /NavigationStack|NavigationView|TabView/.test(all)
      : /UINavigationController|UITabBarController/.test(all);
  return {
    language: 'Swift',
    version: target ? `iOS ${target}` : undefined,
    kind: 'mobile-app',
    platforms: [/SDKROOT = macosx/.test(pbx) && !/SDKROOT = iphoneos/.test(pbx) ? 'macos' : 'ios'],
    entrypoints: [entry],
    routes: { source: 'none', files: [] },
    commands: {
      build:
        `xcodebuild ${projArg} -scheme ${sh(scheme)} -destination 'generic/platform=iOS Simulator' build`.replace(
          /\s+/g,
          ' ',
        ),
      test: `xcodebuild ${projArg} -scheme ${sh(scheme)} -destination 'platform=iOS Simulator,name=iPhone 16' test`.replace(
        /\s+/g,
        ' ',
      ),
    },
    ports: [],
    database: engines.length || orm ? { engines, ...(orm ? { orm } : {}) } : undefined,
    auth,
    packageManager: v.exists('Podfile')
      ? 'cocoapods'
      : v.exists('Package.swift') || /XCRemoteSwiftPackageReference/.test(pbx)
        ? 'swiftpm'
        : undefined,
    features: nav ? ['navigation'] : [],
    confidence: proj ? 0.95 : 0.8,
    // The app owns its sub-folders (target folders hold an Info.plist and Swift files of the same app).
    owns: v
      .list()
      .filter((e) => e.dir && !/\.(xcodeproj|xcworkspace)$/.test(e.name))
      .map((e) => e.name),
    evidence: [
      ...(proj ? [ev(`${proj}/project.pbxproj`, 'Xcode project')] : []),
      ...(!proj && v.first('project.yml', 'Project.swift', 'Package.swift', 'Info.plist')
        ? [
            ev(
              v.first('project.yml', 'Project.swift', 'Package.swift', 'Info.plist') as string,
              'Apple project file',
            ),
          ]
        : []),
      ev(entry, ui === 'swiftui' ? '@main App (SwiftUI)' : 'UIApplicationDelegate (UIKit)'),
    ],
  };
}
