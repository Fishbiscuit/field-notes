# Field Notes

A pocket journal for people who want to keep the small details of a walk. Try the fictional Rain Garden walk, add observations to the card tray, then turn the notes you choose into a narrative on the typewriter sheet. You can also write directly on the sheet and export your journal as Markdown.

## Run locally

Use a version of Node.js supported by Vite 8 and desktop Chrome for the on-device feature.

```sh
npm ci
npm run dev
```

Open the loopback URL printed by Vite. Use **Add a note** to capture an observation, or edit a sample card. Choose **Suggest a title on this device** to start Chrome’s model download or run it if it is already installed. Chrome chooses its installed model and exposes no model version to JavaScript. Check `chrome://on-device-internals` when the model variant matters.

The tested title runtime was Chrome Dev 160.0.8171.0 on macOS, with the Gemma 4 for Built-in AI experiment enabled. Chrome reported `gemma4_component` 2026.11.3.1140, and Firebase reported `ON_DEVICE`. This identifies the tested runtime as the Gemma 4 preview. Organizer confirmation that it satisfies the contest’s Gemini Nano 4 requirement is pending.

The journal runs without a Firebase project. Notes, selections and the draft are saved in this browser. Export gives you a Markdown copy of the draft and all notes, including unselected notes. Cloud generation needs the following setup.

## Set up cloud drafts

1. Create or use a Firebase project and register a web app. In **Firebase AI Logic**, enable the Gemini Developer API. Verify that the selected model is available for your project. The Spark plan offers free-tier access to supported models with quotas.
2. Copy `.env.example` to `.env.local`. Fill in the Firebase web app API key, project ID and app ID from Project settings. These are web app identifiers. Keep Gemini API keys, service account keys and App Check debug tokens out of the app.
3. For a deployed app, register a score-based reCAPTCHA Enterprise site key for the hosting domain, set `VITE_RECAPTCHA_ENTERPRISE_SITE_KEY` and enforce Firebase AI Logic in App Check.
4. For a private loopback development session, set `VITE_APPCHECK_LOCAL_DEBUG=true`. Restart Vite, select a sample observation and open **Review selected notes** and confirm **Send to Gemini** once. The SDK prints a debug token in the browser’s developer console. Register it privately in **App Check → Apps → Manage debug tokens** and retry. Revoke it after testing. The debug flag is disabled in production builds.
5. Run `npm run build` and serve `dist/` over HTTPS on the domain registered for App Check.

[Firebase AI Logic setup](https://firebase.google.com/docs/ai-logic/get-started) · [App Check for AI Logic](https://firebase.google.com/docs/ai-logic/app-check) · [Local debug setup](https://firebase.google.com/docs/app-check/web/debug-provider)

## How requests are routed

- **Title suggestion** uses Firebase AI Logic’s `ONLY_ON_DEVICE` mode with Chrome’s Prompt API. The app applies a suggestion only when the response reports `ON_DEVICE`. Type a title yourself if the model is unavailable or the request fails.
- **Walk narrative** uses Firebase AI Logic’s `ONLY_IN_CLOUD` mode. The review shows the exact titles and text that will be shared with Gemini and lists the excluded notes. Selecting and reviewing notes keeps the text in the browser. Only **Send to Gemini** starts a cloud draft request. It first obtains an App Check token and accepts a draft only when the response reports `IN_CLOUD`. A failed request preserves notes and the current draft.
- **Storage and export** use the browser’s local storage and a local file download. The fictional sample content and the generated typewriter and ink illustrations were made for Field Notes.

[Firebase web inference modes and source reporting](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options) · [Chrome Prompt API requirements](https://developer.chrome.com/docs/ai/prompt-api)
