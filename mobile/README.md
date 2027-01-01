# NAMETS app

The Flutter app for Android and iPhone. It reads the website's public API (`/api/v1`) and holds no keys or passwords.

| Section | Works offline |
| --- | --- |
| Today: prayer times, verse of the day, events, announcements | What was last loaded |
| Qur'an: reader, recitation, place kept | Surahs already opened (not the audio) |
| Letters: all 29, sounds, tracing, quiz | Yes, except the words recited by al-Husary |
| Duas | Lists already opened |

Tajweed lessons, prophet stories, practice tests and accounts open the website for now.

## Run

    flutter pub get
    flutter run
    flutter run --dart-define=SITE=http://10.0.2.2:8000   # a local server, from the Android emulator

## Check

    flutter analyze
    flutter test

## Letters

`tool/sync_letters.sh` copies the letters course and its sounds from the website. Run it after either changes.

## Before the stores

- The release build is signed with the debug key. Make a real key, keep it out of this repository, and set it in `android/app/build.gradle.kts`.
- The app id is `org.namets.app`. It cannot change after the first upload.
