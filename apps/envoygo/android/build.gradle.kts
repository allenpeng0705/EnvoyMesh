allprojects {
    repositories {
        google()
        mavenCentral()
    }
}

val newBuildDir: Directory =
    rootProject.layout.buildDirectory
        .dir("../../build")
        .get()
rootProject.layout.buildDirectory.value(newBuildDir)

subprojects {
    val newSubprojectBuildDir: Directory = newBuildDir.dir(project.name)
    project.layout.buildDirectory.value(newSubprojectBuildDir)
}
subprojects {
    // Registered before evaluationDependsOn, which evaluates :app right away.
    // Older plugins such as file_picker 8.x compile against API 34, while
    // flutter_plugin_android_lifecycle requires 36 or later.
    afterEvaluate {
        val android = extensions.findByName("android") ?: return@afterEvaluate
        if (android !is com.android.build.gradle.BaseExtension) return@afterEvaluate
        val current = android.compileSdkVersion
            ?.removePrefix("android-")
            ?.substringBefore(".")
            ?.toIntOrNull()
        if (current != null && current < 36) {
            android.compileSdkVersion(36)
        }
    }
    project.evaluationDependsOn(":app")
}

tasks.register<Delete>("clean") {
    delete(rootProject.layout.buildDirectory)
}
