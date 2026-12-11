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
