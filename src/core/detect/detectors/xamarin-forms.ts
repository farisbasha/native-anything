import { ev, filesMatching } from '../lib.js';
import type { Detector } from '../types.js';

/**
 * A Xamarin.Forms application: the shared project (a `*.csproj` with a `Xamarin.Forms` package reference that is not a
 * platform head), with its XAML pages, Shell routes and the platform heads next to it (`*.Android`, `*.iOS`).
 */
// project type GUIDs of the Xamarin.Android, Xamarin.iOS and UWP heads, and the head-only properties
const PLATFORM_HEAD =
  /<AndroidApplication>|<TargetPlatformIdentifier>UAP|EFBA0AD7-5A72-4C68-AF49-83D382785DCF|FEACFBD2-3405-455C-9665-78FE426C6842|A5A43C5B-DE2A-4C0C-9213-0A381AF9435A/i;

export const xamarinForms: Detector = {
  id: 'xamarin-forms',
  title: 'Xamarin.Forms',
  language: 'C#',
  frameworkId: 'xamarin-forms',
  kind: 'mobile-app',
  manifests: ['*.csproj'],
  detect(v) {
    const proj = v.match(/\.csproj$/).find((f) => {
      const t = v.text(f) ?? '';
      // the platform heads (Xamarin.Android, Xamarin.iOS, UWP) also reference Xamarin.Forms: only the shared project counts
      return /<PackageReference\s+Include="Xamarin\.Forms"/.test(t) && !PLATFORM_HEAD.test(t);
    });
    if (!proj) return undefined;
    const t = v.text(proj) ?? '';
    const version = /<PackageReference\s+Include="Xamarin\.Forms"\s+Version="([^"]+)"/.exec(t)?.[1];
    const shell = filesMatching(v, ['.xaml'], /<Shell[\s>]/, 4);
    const routes = filesMatching(v, ['.cs'], /Routing\.RegisterRoute\(/, 8);
    const pages = filesMatching(v, ['.xaml'], /<ContentPage[\s>]/, 40);
    const heads = v
      .list('..')
      .filter((e) => e.dir && /\.(Android|Droid|iOS|UWP)$/i.test(e.name))
      .map((e) => (/\.(Android|Droid)$/i.test(e.name) ? 'android' : /\.iOS$/i.test(e.name) ? 'ios' : 'uwp'));
    return {
      language: 'C#',
      version,
      kind: 'mobile-app',
      platforms: heads.length ? [...new Set(heads)] : ['android', 'ios'],
      entrypoints: v.exists('App.xaml') ? ['App.xaml'] : [],
      routes: {
        source: routes.length || pages.length ? 'files' : 'none',
        files: [...new Set([...shell, ...routes, ...pages])],
      },
      commands: {
        install: 'msbuild -t:Restore',
        build: 'msbuild -t:SignAndroidPackage (in the Android head)',
      },
      packageManager: 'nuget',
      features: [...(shell.length ? ['shell'] : [])],
      confidence: 0.9,
      evidence: [
        ev(proj, `Xamarin.Forms ${version ?? ''} package reference in the shared project`.replace('  ', ' ')),
      ],
    };
  },
};
