import { depFacts, ev, filesMatching, openApiFiles, portsIn, sh } from '../lib.js';
import type { Detector } from '../types.js';

export const aspnetCore: Detector = {
  id: 'aspnet-core',
  title: 'ASP.NET Core',
  language: 'C#',
  frameworkId: 'aspnet-core',
  kind: 'backend',
  manifests: ['*.csproj'],
  detect(v) {
    const proj = v.match(/\.csproj$/).find((f) => /Sdk="Microsoft\.NET\.Sdk\.Web"/.test(v.text(f) ?? ''));
    if (!proj) return undefined;
    const t = v.text(proj) ?? '';
    const tfm = /<TargetFrameworks?>([^<;]+)/.exec(t)?.[1];
    const pkgs = [...t.matchAll(/<PackageReference\s+Include="([^"]+)"/g)].map((m) => m[1]).sort();
    const facts = depFacts(pkgs, proj);
    const launch = v.text('Properties/launchSettings.json');
    const ports = portsIn(launch, v.text('appsettings.json'));
    const controllers = filesMatching(v, ['.cs'], /\[ApiController\]|\[Route\(/, 12);
    const minimal = filesMatching(v, ['.cs'], /\.Map(Get|Post|Put|Patch|Delete|Group)\(/, 6);
    const oa = openApiFiles(v);
    const routes = [...controllers, ...minimal];
    return {
      language: 'C#',
      version: tfm,
      kind: 'backend',
      platforms: ['server'],
      entrypoints: v.exists('Program.cs') ? ['Program.cs'] : [],
      routes: oa.length
        ? { source: 'openapi', files: oa }
        : { source: routes.length ? 'files' : 'none', files: [...new Set(routes)] },
      commands: {
        install: 'dotnet restore',
        build: 'dotnet build',
        run: `dotnet run --project ${sh(proj)}`,
        test: 'dotnet test',
      },
      ports: ports.length ? ports.slice(0, 2) : [5000],
      database: facts.database,
      auth: facts.auth,
      packageManager: 'nuget',
      features: [
        ...(minimal.length ? ['minimal-api'] : []),
        ...(controllers.length ? ['controllers'] : []),
        ...(pkgs.some((p) => /Swashbuckle|Microsoft\.AspNetCore\.OpenApi/.test(p)) ? ['openapi-served'] : []),
      ],
      confidence: v.exists('Program.cs') ? 0.96 : 0.88,
      evidence: [ev(proj, 'Microsoft.NET.Sdk.Web project'), ...facts.evidence],
    };
  },
};
