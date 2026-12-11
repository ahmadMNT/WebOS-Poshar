#!/bin/sh
# Builds the Android TV app. Uses the Java that comes with Android Studio if none is set.
set -e
cd "$(dirname "$0")/../android"
STUDIO="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
if [ -z "$JAVA_HOME" ] && [ -d "$STUDIO" ]; then export JAVA_HOME="$STUDIO"; fi
if [ ! -f local.properties ] && [ -z "$ANDROID_HOME" ]; then
  echo "sdk.dir=$HOME/Library/Android/sdk" > local.properties
fi
./gradlew assembleDebug -q
mkdir -p ../out
cp app/build/outputs/apk/debug/app-debug.apk ../out/zoooz-androidtv.apk
echo "Android TV app: out/zoooz-androidtv.apk"
