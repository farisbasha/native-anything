// The Kotlin and Ktor port of gothinkster/spring-boot-realworld-example-app. Built by rig/Dockerfile.new
// (`gradle installDist`); the versions are the ones packs/spring-to-ktor names as tested.
plugins {
    kotlin("jvm") version "2.5.0"
    application
}

repositories { mavenCentral() }

val ktor = "3.6.3"
val exposed = "1.6.2"

dependencies {
    implementation("io.ktor:ktor-server-core:$ktor")
    implementation("io.ktor:ktor-server-netty:$ktor")
    implementation("io.ktor:ktor-server-auth:$ktor")
    implementation("io.ktor:ktor-server-default-headers:$ktor")
    implementation("io.ktor:ktor-server-auto-head-response:$ktor")
    // not used by the port: on the classpath for the planted defect `ktor-cors-plugin` (rig/mutants.json), which
    // swaps the Spring-shaped CORS plugin for Ktor's own
    implementation("io.ktor:ktor-server-cors:$ktor")
    implementation("org.jetbrains.exposed:exposed-core:$exposed")
    implementation("org.jetbrains.exposed:exposed-jdbc:$exposed")
    implementation("org.xerial:sqlite-jdbc:3.55.0.0")
    implementation("com.fasterxml.jackson.core:jackson-databind:2.23.1")
    implementation("com.auth0:java-jwt:4.6.2")
    implementation("org.mindrot:jbcrypt:0.4")
    implementation("ch.qos.logback:logback-classic:1.6.10")
}

application {
    mainClass.set("realworld.MainKt")
}
