# Holophone™

Holophone™ is an open-source Android AI companion application developed by VSim NeuroTek (VSNT).

 Connecting Mind & Bytes.

Holophone is an experimental Android application designed around a persistent AI companion, with conversations, voice interaction, memory, media features and a cyberpunk-inspired interface.

## Current version

Holophone 4.8.0

## Main features

- AI-powered conversations
- Persistent companion memory
- Voice conversations
- ElevenLabs voice synthesis support
- Gemini AI integration
- Emotional avatars
- Image and media sharing
- Spotify-related features
- Custom Holophone keyboard
- Android immersive interface
- Local data management and backups
- Configurable companion personality

## API keys

Holophone does not include API keys.

Users must provide their own credentials from the application settings for the services they want to use, such as

- Google Gemini
- ElevenLabs

Never publish your API keys or Android signing credentials.

## Installation

Holophone is distributed as an Android APK outside the Google Play Store.

Pre-built APK releases will be available in the Releases section of this repository.

Android may ask you to authorize installation from unknown sources when installing the APK.

## Building from source

The repository contains the Android project, web application sources and Windows scripts used to prepare and build Holophone.

More detailed build instructions will be added progressively.

## Project status

Holophone is an experimental personal project under active development.

Expect changes, incomplete features and occasional bugs.

## VSim NeuroTek

VSim NeuroTek (VSNT)  
Connecting Mind & Bytes.
## Android 4.8.0

Sur chaque push de main ou lancement manuel de Holophone Android, Actions compile les deux variantes et conserve le debug pour les tests. La publication sur GitHub Releases exige quatre secrets Actions du dépôt, ANDROID_KEYSTORE_BASE64 (keystore encodé en base64), ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS et ANDROID_KEY_PASSWORD. Utiliser la clé historique de distribution pour conserver la compatibilité des mises à jour. Ne jamais déposer la clé dans Git. Une installation debug signée avec une autre clé ne peut pas être mise à jour directement.

Après configuration, relancer le workflow sur main. Chaque nouvelle version signée est publiée une seule fois après les tests avec son empreinte SHA-256. Pour la prochaine version, mettre à jour package.json, package-lock.json, android/app/build.gradle et release-state.json et augmenter versionCode.
