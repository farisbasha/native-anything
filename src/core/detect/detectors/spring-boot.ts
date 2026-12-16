import { ev, existing, filesMatching, openApiFiles, portsIn } from '../lib.js';
import type { DatabaseInfo, Detector, Evidence } from '../types.js';
import type { DirView } from '../view.js';

const JDBC: Record<string, string> = {
  postgresql: 'postgres',
  mysql: 'mysql',
  mariadb: 'mysql',
  h2: 'h2',
  sqlserver: 'sqlserver',
  oracle: 'oracle',
  sqlite: 'sqlite',
};

function buildText(v: DirView): { file: string; text: string; tool: 'maven' | 'gradle' } | undefined {
  const pom = v.text('pom.xml');
  if (pom) return { file: 'pom.xml', text: pom, tool: 'maven' };
  const g = v.gradle();
  const all = g.modules.map((m) => m.text).join('\n');
  if (g.modules.length) return { file: g.modules[0].file, text: all, tool: 'gradle' };
  return undefined;
}

export const springBoot: Detector = {
  id: 'spring-boot',
  title: 'Spring Boot',
  language: 'Java',
  frameworkId: 'spring',
  kind: 'backend',
  manifests: ['pom.xml', 'build.gradle', 'build.gradle.kts', 'settings.gradle', 'settings.gradle.kts'],
  detect(v) {
    const b = buildText(v);
    if (!b || !/spring-boot|org\.springframework\.boot/.test(b.text)) return undefined;
    const version =
      /<parent>[\s\S]*?spring-boot-starter-parent[\s\S]*?<version>([^<]+)<\/version>/.exec(b.text)?.[1] ??
      /org\.springframework\.boot['"]?\)?\s*(?:version\s*)?['"]([\d.]+[\w.-]*)['"]/.exec(b.text)?.[1];
    const kotlin =
      /kotlin\(|org\.jetbrains\.kotlin|kotlin-maven-plugin/.test(b.text) || v.isDir('src/main/kotlin');
    const props = existing(v, [
      'src/main/resources/application.properties',
      'src/main/resources/application.yml',
      'src/main/resources/application.yaml',
    ]);
    const pt = props.map((f) => v.text(f) ?? '').join('\n');
    const jdbc = /jdbc:(\w+):/.exec(pt)?.[1];
    const engines = new Set<string>();
    if (jdbc) engines.add(JDBC[jdbc] ?? jdbc);
    if (/postgresql/.test(b.text)) engines.add('postgres');
    if (/mysql-connector|mariadb-java-client/.test(b.text)) engines.add('mysql');
    if (/com\.h2database/.test(b.text)) engines.add('h2');
    if (/spring-boot-starter-data-mongodb/.test(b.text)) engines.add('mongodb');
    const orm = /spring-boot-starter-data-jpa/.test(b.text)
      ? 'JPA (Hibernate)'
      : /jooq/.test(b.text)
        ? 'jOOQ'
        : /mybatis/.test(b.text)
          ? 'MyBatis'
          : undefined;
    const database: DatabaseInfo | undefined =
      engines.size || orm
        ? {
            engines: [...engines],
            ...(orm ? { orm } : {}),
            ...(/\$\{(SPRING_DATASOURCE_URL|DATABASE_URL|DB_URL)/.exec(pt)
              ? { urlEnv: /\$\{(SPRING_DATASOURCE_URL|DATABASE_URL|DB_URL)/.exec(pt)?.[1] }
              : {}),
          }
        : undefined;
    const auth = [
      ...(/spring-boot-starter-security/.test(b.text) ? ['spring-security'] : []),
      ...(/oauth2-resource-server|jjwt|java-jwt/.test(b.text) ? ['jwt'] : []),
      ...(/oauth2-client/.test(b.text) ? ['oauth'] : []),
    ];
    const ext = kotlin ? '.kt' : '.java';
    const controllers = filesMatching(v, [ext], /@(Rest)?Controller\b/, 12, 'src/main');
    const ports = portsIn(pt);
    const wrapper =
      b.tool === 'maven'
        ? v.exists('mvnw')
          ? './mvnw'
          : 'mvn'
        : v.exists('gradlew')
          ? './gradlew'
          : 'gradle';
    const app = filesMatching(v, [ext], /@SpringBootApplication/, 1, 'src/main');
    const oa = openApiFiles(v);
    const evidence: Evidence[] = [ev(b.file, 'Spring Boot plugin or starter')];
    if (jdbc) evidence.push(ev(props[0], `datasource jdbc:${jdbc}`));
    if (app[0]) evidence.push(ev(app[0], '@SpringBootApplication'));
    return {
      language: kotlin ? 'Kotlin' : 'Java',
      version,
      kind: 'backend',
      platforms: ['server'],
      entrypoints: app,
      routes: oa.length
        ? { source: 'openapi', files: oa }
        : { source: controllers.length ? 'files' : 'none', files: controllers },
      commands:
        b.tool === 'maven'
          ? {
              install: `${wrapper} -q -DskipTests package`,
              build: `${wrapper} -DskipTests package`,
              run: `${wrapper} spring-boot:run`,
              test: `${wrapper} test`,
            }
          : { build: `${wrapper} bootJar`, run: `${wrapper} bootRun`, test: `${wrapper} test` },
      ports: ports.length ? ports.slice(0, 1) : [8080],
      database,
      auth,
      packageManager: b.tool,
      features: /springdoc-openapi/.test(b.text) ? ['openapi-served'] : [],
      confidence: app.length ? 0.97 : 0.88,
      evidence,
    };
  },
};
