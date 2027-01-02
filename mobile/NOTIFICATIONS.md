# Phone notifications with Firebase

When an executive publishes an announcement or an upcoming event, phones that asked for news get a notification, even when the app is closed. The code is ready. It stays switched off until the steps below are done, because they need a Google account that NAMETS owns.

Phones follow one of two topics, `announcements` and `events`. No name, email or phone number is sent to Firebase. An announcement set to publish later does not send a notification.

## 1. Make the Firebase project

1. Open <https://console.firebase.google.com> with a Google account that belongs to NAMETS, not to one person.
2. **Create a project**, name it NAMETS. Analytics is not needed.
3. **Add app > Android**. Package name: `org.namets.app`. Register, and skip the remaining steps.
4. **Add app > Apple**. Bundle ID: `org.namets.app`. Register, and skip the remaining steps.

## 2. Copy the five values

In **Settings > General**, under **Your apps**, and in the two config files you can download there:

| Value | In `google-services.json` (Android) | In `GoogleService-Info.plist` (iPhone) |
|---|---|---|
| Project ID | `project_id` | `PROJECT_ID` |
| Sender ID | `project_number` | `GCM_SENDER_ID` |
| App ID | `mobilesdk_app_id` | `GOOGLE_APP_ID` |
| API key | `current_key` | `API_KEY` |

These values are names, not secrets. The config files themselves do not go in the repository.

## 3. Let the website send

1. In Firebase: **Settings > Service accounts > Generate new private key > Generate key**. A JSON file downloads.
2. **This file is a secret.** Anyone who has it can send notifications as NAMETS. Never put it in GitHub, WhatsApp or email.
3. On Render, open the NAMETS service, then **Environment > Add environment variable**. Name: `FIREBASE_SERVICE_ACCOUNT`. Value: everything inside the JSON file. Save; the site restarts.

## 4. Build the Android app with the values

    flutter build apk --release --target-platform android-arm64 \
      --dart-define=FIREBASE_API_KEY=... \
      --dart-define=FIREBASE_PROJECT_ID=... \
      --dart-define=FIREBASE_SENDER_ID=... \
      --dart-define=FIREBASE_ANDROID_APP_ID=...

## 5. Build the iPhone app with the values

On GitHub: **Settings > Secrets and variables > Actions > Variables**, add `FIREBASE_IOS_API_KEY`, `FIREBASE_PROJECT_ID`, `FIREBASE_SENDER_ID` and `FIREBASE_IOS_APP_ID`. Every later iPhone build includes them.

iPhones also need a key from Apple, which comes with the paid membership:

1. At <https://developer.apple.com/account/resources/authkeys/list>, add a key with **Apple Push Notifications service (APNs)** ticked. Download the `.p8` file and note the key ID.
2. In Firebase: **Settings > Cloud Messaging**. Under the Apple app, **APNs authentication key > Upload**. Give the file, the key ID and the team ID.

An app installed with a free Apple ID works, but should not be expected to receive notifications.

## 6. Test it

1. Install the new app. Open **Settings > Notifications** and turn on news. Allow notifications when the phone asks.
2. Close the app.
3. On the dashboard, publish a test announcement.
4. The notification should arrive within a minute. Tap it: the announcement opens.

If nothing arrives:

- The news switch is missing in the app: it was built without the values in step 4 or 5.
- The Render log says `FIREBASE_SERVICE_ACCOUNT is not a complete service account key`: paste the whole file again.
- Android phones need Google Play services. Huawei phones without them cannot receive these.
- Check that browser notifications are switched on in the site settings on the dashboard; the same switch covers phones.
