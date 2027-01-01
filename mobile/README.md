# NAMETS app

The whole NAMETS website as a Flutter app for Android and iPhone. It uses the website's public API (`/api/v1`) and holds no keys or passwords.

## What is inside the app

These work with no connection: the Qur'an with its translations, 968 recited ayahs, hadith, duas, the tajweed course with its recited words, the Arabic letters, the Study Hub, the prophets' stories and their 3D world, the life of the Prophet ﷺ, signs and miracles, and the public course documents.

News, events, prayer times, the gallery and the shop show what was packed or last loaded, then refresh. Accounts, practice tests, exams, messages and orders need a connection.

Payments, live guides, the tutor's test tools and the executives' dashboard open as the site's own pages inside the app. The executives' dashboard asks for its own sign-in.

## Pack the content first

The content is about 200 MB, so it is not in git. Fetch and build it once, and again when the website's content changes:

    python3 tool/pack.py              # everything
    python3 tool/pack.py site quran   # only some parts

Build the website (`static/spa`) before packing `site`. Never pack exam pages: they name students and their marks. Never pack answer keys either. `flutter test` checks for both.

## Run

    flutter pub get
    flutter run
    flutter run --dart-define=SITE=http://10.0.2.2:8000   # a local server, from the Android emulator

## Check

    flutter analyze
    flutter test                                          # needs the pack
    SHOTS=/some/folder ONLY=light- flutter test test/shots_test.dart   # pictures of the screens

## Build

    flutter build apk --release --target-platform android-arm64

## Before the stores

- The release build is signed with the debug key. Make a real key, keep it out of this repository, and set it in `android/app/build.gradle.kts`.
- The app id is `org.namets.app`. It cannot change after the first upload.
- Google Play limits how large the first download may be. The recitations may have to move to a Play asset pack.
- The iPhone app has not been built or tried yet. That needs Xcode.
