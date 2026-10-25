/**
 * Google sign-in for reading and writing delivery sheets, in the browser.
 *
 * There is no app login. Each viewer signs in with their own Google account
 * and the planner acts as them, so it can only open sheets they can. The
 * `drive.file` scope narrows that further, to sheets the viewer picks in
 * Google's file picker (once per sheet) or tabs the planner creates. It is a
 * non-sensitive scope, so the app needs no Google verification.
 *
 * The access token lives in memory only and lasts about an hour.
 */

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
/** The Google Cloud project number; the picker grants it the sheets
 * people pick. */
const APP_ID = process.env.NEXT_PUBLIC_GOOGLE_PROJECT_NUMBER;

const SCOPE = "https://www.googleapis.com/auth/drive.file";
const IDENTITY_SCRIPT = "https://accounts.google.com/gsi/client";
const PICKER_SCRIPT = "https://apis.google.com/js/api.js";

interface TokenResponse {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
}

interface PickerView {
  setMode(mode: string): PickerView;
  setFileIds(fileIds: string): PickerView;
}

interface PickerResponse {
  action: string;
  docs?: { id: string }[];
}

interface PickerBuilder {
  setAppId(appId: string): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  addView(view: PickerView): PickerBuilder;
  setCallback(callback: (data: PickerResponse) => void): PickerBuilder;
  build(): { setVisible(visible: boolean): void };
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2: {
          initTokenClient(config: {
            client_id: string;
            scope: string;
            callback: (response: TokenResponse) => void;
            error_callback?: (error: { type: string }) => void;
          }): { requestAccessToken(overrides?: { prompt?: string }): void };
        };
      };
      picker?: {
        DocsView: new (viewId: string) => PickerView;
        PickerBuilder: new () => PickerBuilder;
        ViewId: { SPREADSHEETS: string };
        DocsViewMode: { LIST: string };
      };
    };
    gapi?: {
      load(
        library: string,
        options: { callback: () => void; onerror?: () => void },
      ): void;
    };
  }
}

/** Sign-in failed or was cancelled. The message is for the viewer. */
export class GoogleAuthError extends Error {}

export function isGoogleConfigured(): boolean {
  return Boolean(CLIENT_ID && API_KEY && APP_ID);
}

const scripts = new Map<string, Promise<void>>();

function loadScript(src: string): Promise<void> {
  let loading = scripts.get(src);
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        scripts.delete(src);
        reject(
          new GoogleAuthError("Couldn't reach Google — check your connection."),
        );
      };
      document.head.appendChild(script);
    });
    scripts.set(src, loading);
  }
  return loading;
}

/**
 * Loads Google's sign-in script ahead of time. Browsers only allow the
 * sign-in popup straight after a click, so it shouldn't wait on a download.
 */
export function preloadGoogleSignIn(): void {
  if (isGoogleConfigured()) void loadScript(IDENTITY_SCRIPT).catch(() => {});
}

let cached: { token: string; expiresAt: number } | null = null;

/** Drops the token, e.g. after Google rejected it as expired. */
export function forgetAccessToken(): void {
  cached = null;
}

/**
 * The viewer's Google access token, signing in first if needed. Call it
 * from a click handler: it may open Google's sign-in popup.
 */
export async function getAccessToken(): Promise<string> {
  if (cached && cached.expiresAt > Date.now() + 60_000) return cached.token;
  if (!isGoogleConfigured()) {
    throw new GoogleAuthError(
      "Google sign-in isn't set up for this site yet — see docs/google-sheets.md.",
    );
  }
  await loadScript(IDENTITY_SCRIPT);
  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) throw new GoogleAuthError("Google sign-in didn't load.");

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: CLIENT_ID!,
      scope: SCOPE,
      callback: (response) => {
        if (response.error || !response.access_token) {
          reject(new GoogleAuthError("Google sign-in didn't complete."));
          return;
        }
        if (!response.scope?.split(" ").includes(SCOPE)) {
          reject(
            new GoogleAuthError(
              "The planner needs permission to see the sheets you pick — sign in again and leave that box ticked.",
            ),
          );
          return;
        }
        cached = {
          token: response.access_token,
          expiresAt: Date.now() + Number(response.expires_in ?? 3600) * 1000,
        };
        resolve(response.access_token);
      },
      error_callback: (error) =>
        reject(
          new GoogleAuthError(
            error.type === "popup_closed"
              ? "Google sign-in was closed before it finished."
              : "Couldn't open Google sign-in — allow pop-ups for this site and try again.",
          ),
        ),
    });
    // An empty prompt skips the consent screen for anyone who already
    // agreed, so returning visitors just see the popup flash.
    client.requestAccessToken({ prompt: "" });
  });
}

/**
 * Opens Google's file picker on spreadsheets and returns the picked one's
 * ID, or null if the viewer closed it. Given an ID, the picker shows only
 * that sheet: picking it is how a viewer lets the planner open a shared
 * link. A sheet they can't access won't appear at all.
 */
export async function pickSpreadsheet(
  token: string,
  spreadsheetId?: string,
): Promise<string | null> {
  await loadScript(PICKER_SCRIPT);
  await new Promise<void>((resolve, reject) => {
    if (!window.gapi) {
      reject(new GoogleAuthError("Google's file picker didn't load."));
      return;
    }
    window.gapi.load("picker", {
      callback: resolve,
      onerror: () =>
        reject(new GoogleAuthError("Google's file picker didn't load.")),
    });
  });
  const picker = window.google?.picker;
  if (!picker) throw new GoogleAuthError("Google's file picker didn't load.");

  return new Promise((resolve) => {
    const view = new picker.DocsView(picker.ViewId.SPREADSHEETS).setMode(
      picker.DocsViewMode.LIST,
    );
    if (spreadsheetId) view.setFileIds(spreadsheetId);
    new picker.PickerBuilder()
      .setAppId(APP_ID!)
      .setOAuthToken(token)
      .setDeveloperKey(API_KEY!)
      .setTitle(
        spreadsheetId
          ? "Select the delivery sheet to open it in the planner"
          : "Choose a delivery sheet",
      )
      .addView(view)
      .setCallback((data) => {
        if (data.action === "picked") resolve(data.docs?.[0]?.id ?? null);
        else if (data.action === "cancel") resolve(null);
      })
      .build()
      .setVisible(true);
  });
}
