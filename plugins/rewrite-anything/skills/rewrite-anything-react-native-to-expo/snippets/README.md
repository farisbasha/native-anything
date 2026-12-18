# Snippets

| File | Use it for |
|---|---|
| [jcenter-to-central.gradle](jcenter-to-central.gradle) | Building the **original** with its old Gradle: JCenter now redirects to repo1.maven.org, which answers hosted runners with 429. Pass it with `--init-script` (rule `pre-port.06`). |
| [debuggable-release.gradle](debuggable-release.gradle) | Building the **Expo port** as a debuggable Release APK, so the seed can write app data with `run-as`. Pass it with `--init-script`; never commit an edited `android/` folder (SKILL.md, step 3). |
