import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

/*
 * Clé de signature fixe, pour que chaque APK (construit ici ou par GitHub) puisse
 * mettre à jour le précédent sur le Portal. Jamais commitée : elle vient de
 * local.properties (signature.fichier, signature.mdp) ou des variables
 * SIGNATURE_FICHIER et SIGNATURE_MDP (secrets GitHub en CI).
 * Sans elle, Gradle signe avec la clé de debug de la machine.
 */
val proprietesLocales = Properties().apply {
    rootProject.file("local.properties").takeIf { it.exists() }?.inputStream()?.use { load(it) }
}
val fichierSignature = (proprietesLocales.getProperty("signature.fichier") ?: System.getenv("SIGNATURE_FICHIER"))
    ?.let { file(it) }?.takeIf { it.exists() }
val mdpSignature = proprietesLocales.getProperty("signature.mdp") ?: System.getenv("SIGNATURE_MDP")

android {
    namespace = "app.portalos.launcher"
    compileSdk = 35

    defaultConfig {
        applicationId = "app.portalos.launcher"
        // Le Portal tourne sous Android 9 ou 10 selon le modèle (le nôtre : 10).
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "0.0.1-phase0"
    }

    signingConfigs {
        if (fichierSignature != null && mdpSignature != null) {
            create("portal") {
                storeFile = fichierSignature
                storePassword = mdpSignature
                keyAlias = "portal-os"
                keyPassword = mdpSignature
            }
        }
    }

    buildTypes {
        debug {
            isMinifyEnabled = false
            signingConfigs.findByName("portal")?.let { signingConfig = it }
        }
    }

    // Contrat de l'API d'OpenVPN for Android (VPN espagnol pour RTVE).
    buildFeatures {
        aidl = true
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
    // WebSocket de l'assistant vocal (Gemini Live).
    implementation("com.squareup.okhttp3:okhttp:4.12.0")
    // Contrôle des apps de musique (aléatoire, lecture d'une playlist de la bibliothèque).
    implementation("androidx.media:media:1.7.0")
    // Mot de réveil hors ligne (Vosk, Apache 2.0) ; le modèle français est téléchargé sur l'appareil.
    implementation("com.alphacephei:vosk-android:0.3.47@aar")
    implementation("net.java.dev.jna:jna:5.13.0@aar")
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
    inputs.files(dossierWeb.resolve("package.json"), dossierWeb.resolve("index.html"), dossierWeb.resolve("telecommande.html"), dossierWeb.resolve("vite.config.ts"), dossierWeb.resolve("tailwind.config.js"))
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
