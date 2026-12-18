plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "app.portalos.launcher"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.portalos.launcher"
        // Le Portal Mini tourne sous un fork d'Android 9 ou 10 : on vise large.
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.0.1-phase0"
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions {
        jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.12.1")
}

/*
 * L'interface web (../web) est construite par Vite directement dans
 * src/main/assets/web avant chaque build Android.
 * Pour s'en passer (assets déjà construits) : ./gradlew assembleDebug -PsansWeb
 */
val dossierWeb = rootProject.file("../web")
val construireWeb by tasks.registering(Exec::class) {
    description = "Construit l'interface web dans les assets"
    workingDir = dossierWeb
    val npm = if (System.getProperty("os.name").lowercase().contains("windows")) "npm.cmd" else "npm"
    commandLine(npm, "run", "build")
    inputs.dir(dossierWeb.resolve("src"))
    inputs.files(dossierWeb.resolve("package.json"), dossierWeb.resolve("index.html"), dossierWeb.resolve("tailwind.config.js"))
    outputs.dir(file("src/main/assets/web"))
    doFirst {
        if (!dossierWeb.resolve("node_modules").exists()) {
            throw GradleException("Dépendances web absentes : lance « npm install » dans le dossier web/.")
        }
    }
}
if (!project.hasProperty("sansWeb")) {
    tasks.named("preBuild") { dependsOn(construireWeb) }
}
