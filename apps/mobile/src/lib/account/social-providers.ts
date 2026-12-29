import type { User } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import * as Crypto from "expo-crypto";
import * as WebBrowser from "expo-web-browser";

import { supabase, supabasePublic } from "../supabase";
import { NO_SOCIAL_PROVIDERS, SOCIAL_REDIRECT_URL, readSocialReturn, socialProvidersFrom, type SocialProviders } from "./social-sign-in";

/** What this phone can offer right now. A provider that is not set up is never shown. */
export async function availableSocialProviders(): Promise<SocialProviders> {
  if (!supabasePublic) return NO_SOCIAL_PROVIDERS;
  try {
    const [answer, appleHere] = await Promise.all([
      fetch(`${supabasePublic.url}/auth/v1/settings`, { headers: { apikey: supabasePublic.key } }),
      AppleAuthentication.isAvailableAsync(),
    ]);
    if (!answer.ok) return NO_SOCIAL_PROVIDERS;
    const on = socialProvidersFrom(await answer.json());
    return { apple: on.apple && appleHere, google: on.google };
  } catch {
    return NO_SOCIAL_PROVIDERS;
  }
}

/** Signs in with Apple's own sheet. Returns null when the person closes it. */
export async function signInWithApple(): Promise<User | null> {
  if (!supabase) return null;
  // Apple signs the hash, Supabase checks it against the original, so a copied answer cannot be reused.
  const nonce = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  let token: string | null;
  try {
    const answer = await AppleAuthentication.signInAsync({ requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL], nonce: hashed });
    token = answer.identityToken;
  } catch (thrown) {
    if ((thrown as { code?: string })?.code === "ERR_REQUEST_CANCELED") return null;
    throw thrown;
  }
  if (!token) throw new Error("No identity token");
  const { data, error } = await supabase.auth.signInWithIdToken({ provider: "apple", token, nonce });
  if (error) throw error;
  return data.user;
}

/** Signs in with Google in the system's sign-in browser. Returns null when the person closes it. */
export async function signInWithGoogle(): Promise<User | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: SOCIAL_REDIRECT_URL, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
  const result = await WebBrowser.openAuthSessionAsync(data.url, SOCIAL_REDIRECT_URL);
  if (result.type !== "success") return null;
  const back = readSocialReturn(result.url);
  if (back.kind === "cancelled") return null;
  if (back.kind === "failed") throw new Error("Google sign-in did not finish");
  const { data: kept, error: refused } = await supabase.auth.setSession({ access_token: back.access_token, refresh_token: back.refresh_token });
  if (refused) throw refused;
  return kept.user;
}
