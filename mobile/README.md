# NAMETS app

The NAMETS website itself as a Flutter app. The pages, their code and their content are inside the phone, so the app looks the same as the website and opens without a connection. When the website is improved and deployed, the app fetches the new version by itself and uses it at the next start.

## How it works

- `lib/core/site.dart` is a small server that only this phone can reach. It hands the page its files, answers questions about the Qur'an, hadith, duas and lessons from the pack (`lib/core/answers.dart`), and passes the rest to the live site. Nothing that belongs to a member is kept by it.
- `lib/pages/web.dart` shows the page and does what a page cannot: vibration, sharing, files, the microphone, PDFs, the back button and payment windows.
- `frontend/app/src/native/` is the part of the website that only runs in the app: the glass bar, the movement between pages, pull to refresh, and the messages to the phone. The website never downloads it.

Accounts, practice tests, exams, messages and orders need a connection. Google does not allow its sign-in inside apps, so members who joined with Google set a password first with "Forgot password".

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
    dart run tool/serve.dart 8790                         # the app's own copy of the site, to open in a browser

## Build

    flutter build apk --release --target-platform android-arm64

## Before the stores

- The release build is signed with the debug key. Make a real key, keep it out of this repository, and set it in `android/app/build.gradle.kts`.
- The app id is `org.namets.app`. It cannot change after the first upload.
- Google Play limits how large the first download may be. The recitations may have to move to a Play asset pack.
- The iPhone app is built on GitHub and has not been tried on a real iPhone yet: see [IPHONE.md](IPHONE.md).
- Notifications need a Firebase project: see [NOTIFICATIONS.md](NOTIFICATIONS.md).
