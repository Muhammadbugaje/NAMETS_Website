# The NAMETS iPhone app: build, install, publish

The Mac this project is written on runs macOS 12, which is too old for current Xcode and for xtool. So the work is split:

1. **GitHub builds the app** on one of its own Macs and gives you one file, `NAMETS-unsigned.ipa`.
2. **xtool signs it with an Apple ID and puts it on your iPhone.** It runs on Linux, on Windows, or on a Mac with macOS 14 or newer.
3. **GitHub sends it to App Store Connect** once NAMETS has the paid Apple membership.

xtool on its own cannot build this app: it builds Swift packages, and this is a Flutter app. It only installs the finished file.

## Before you start: switch the GitHub build on, once

GitHub only lets the owner add a build file, so this step is yours:

1. Open `mobile/iphone-build.yml` in the repository and copy everything in it.
2. Go to <https://github.com/Muhammadbugaje/NAMETS_Website/new/main?filename=.github/workflows/iphone.yml>.
3. Paste, then press **Commit changes**. The first build starts by itself.

## Part 1. Get the app file from GitHub

A build starts by itself when the iPhone code on `main` changes. To start one yourself:

1. Open <https://github.com/Muhammadbugaje/NAMETS_Website/actions> and sign in.
2. Choose **iPhone app**, then **Run workflow**. Leave the App Store box empty. Press **Run workflow**.
3. Wait for the green tick. The first build is the slowest, because it also fetches the lessons and recitations.
4. Open the finished run. Under **Artifacts**, download **NAMETS-iPhone** and unzip it. Inside is `NAMETS-unsigned.ipa`.

If **iPhone app** is not in the list, the step above has not been done yet.

## Part 2. Put it on your iPhone with xtool

You need an iPhone, its cable, and an Apple ID. Signing in with a password uses Apple services that are not public, so xtool's authors suggest making a spare Apple ID for this.

### On Linux, or Windows with WSL

Install these first:

- Swift 6.4, from <https://swift.org/install>
- `usbmuxd`, which talks to the iPhone: `sudo apt-get install usbmuxd`
- `Xcode_27.1.xip`, from <https://developer.apple.com/download/all/> (sign in with the Apple ID; it is a very large file)
- Windows only: USBIPD, from <https://learn.microsoft.com/windows/wsl/connect-usb>, so WSL can see the iPhone

Then install xtool:

    curl -fL "https://github.com/xtool-org/xtool/releases/latest/download/xtool-$(uname -m).AppImage" -o xtool
    chmod +x xtool
    sudo mv xtool /usr/local/bin/
    xtool --help

### On a Mac with macOS 14 or newer

Install Xcode from the App Store and open it once. Then:

    brew install xtool-org/tap/xtool

### Set it up, once

    xtool setup

- Choose `1` (password) with a free Apple ID, or `0` (API key) if NAMETS has the paid membership.
- On Linux it then asks for the path to the `Xcode.xip` file.

### Install the app

1. Connect the iPhone with the cable, unlock it, and tap **Trust**.
2. Check that it is seen:

        xtool devices

3. Install:

        xtool install NAMETS-unsigned.ipa

4. On the iPhone, if it says the developer is not trusted: Settings > General > VPN & Device Management, choose the Apple ID, then **Trust**.
5. If it asks for Developer Mode: Settings > Privacy & Security > Developer Mode, turn it on, and restart.

**With a free Apple ID the app stops opening after 7 days.** Run `xtool install` again to renew it. A free Apple ID can register up to 3 devices. This is good for trying the app, not for giving it to members.

## Part 3. TestFlight and the App Store

This needs the Apple Developer Program: 99 US dollars a year, at <https://developer.apple.com/programs/enroll/>. Apple has a fee waiver for some nonprofits and accredited schools. Its page does not list Nigeria, so ask Apple before paying: <https://developer.apple.com/support/fee-waiver/>.

1. At <https://developer.apple.com/account/resources/identifiers/list>, add an **App ID** with the bundle ID `org.namets.app`, and tick **Push Notifications**.
2. At <https://appstoreconnect.apple.com>, choose **Apps**, **+**, **New App**: iOS, name NAMETS, bundle ID `org.namets.app`.
3. Still there: **Users and Access > Integrations > App Store Connect API**. Generate a **Team Key**. Its role must be able to manage certificates (**Admin**). Download the `.p8` file; Apple lets you download it only once. Note the key ID and the issuer ID.
4. On GitHub: **Settings > Secrets and variables > Actions > Secrets**, add:

   | Name | Value |
   |---|---|
   | `APPLE_TEAM_ID` | the 10-character team ID from your Apple membership page |
   | `APPSTORE_KEY_ID` | the key ID |
   | `APPSTORE_ISSUER_ID` | the issuer ID |
   | `APPSTORE_PRIVATE_KEY` | everything inside the `.p8` file |

5. Run **iPhone app** again, this time ticking the App Store box.
6. In App Store Connect open **TestFlight**, add testers, and try the app on real phones first.
7. Add screenshots, a description, the privacy answers and the privacy page (`/app/privacy`), then **Submit for Review**.

Good to know before you submit:

- Apple can refuse apps that are only a website. Point the reviewer to what works without internet: the Quran, recitation, hadith, lessons and prayer times.
- Members can create an account, so Apple expects a way to delete it inside the app. Today **Settings > Delete my account** sends the request to ICT, who carries it out by hand. Apple may ask for it to be automatic.
- The app id `org.namets.app` cannot change after the first upload.

## What has not been tried

The GitHub build has not run yet, nobody has opened the app on a real iPhone, and Part 3 cannot be tested without the paid account. If a step fails, the log of the GitHub run says which one.

Notifications are set up separately: see [NOTIFICATIONS.md](NOTIFICATIONS.md).
