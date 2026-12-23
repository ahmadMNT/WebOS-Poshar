plugins {
    id("com.android.application")
}

android {
    namespace = "com.zoooz.tv"
    compileSdk = 36

    defaultConfig {
        // The store identity of the app. It can't change once published.
        applicationId = "com.zoooz.tv"
        minSdk = 23
        targetSdk = 36
        versionCode = 1
        versionName = "1.0.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    // Runs our script in YouTube's page before the page's own. The last version for Android 6 (minSdk 23).
    implementation("androidx.webkit:webkit:1.15.0")
}
