plugins {
  id("org.springframework.boot") version "3.3.5"
  kotlin("jvm") version "2.0.21"
}
dependencies {
  implementation("org.springframework.boot:spring-boot-starter-webflux")
  runtimeOnly("com.mysql:mysql-connector-j")
}
