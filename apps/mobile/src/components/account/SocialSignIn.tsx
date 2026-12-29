import type { User } from "@supabase/supabase-js";
import * as AppleAuthentication from "expo-apple-authentication";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";

import { PressScale } from "../../design-system/Pressable";
import { Text } from "../../design-system/Text";
import { availableSocialProviders, signInWithApple, signInWithGoogle } from "../../lib/account/social-providers";
import { NO_SOCIAL_PROVIDERS } from "../../lib/account/social-sign-in";
import { useTheme } from "../../theme/ThemeProvider";
import { radius, size } from "../../theme/tokens";

type Props = { creating: boolean; busy: boolean; onBusy: (busy: boolean) => void; onError: (message: string | null) => void; onSignedIn: (user: User) => void };

/** Apple and Google buttons. Shows nothing until a provider is set up and usable on this phone. */
export function SocialSignIn({ creating, busy, onBusy, onError, onSignedIn }: Props) {
  const { c, isDark } = useTheme();
  const [on, setOn] = useState(NO_SOCIAL_PROVIDERS);

  useEffect(() => {
    let alive = true;
    void availableSocialProviders().then((found) => { if (alive) setOn(found); });
    return () => { alive = false; };
  }, []);

  async function run(name: string, signIn: () => Promise<User | null>) {
    if (busy) return;
    onError(null);
    onBusy(true);
    try {
      const user = await signIn();
      if (user) onSignedIn(user);
    } catch {
      onError(`${name} sign-in did not finish. Please try again, or use your email.`);
    } finally {
      onBusy(false);
    }
  }

  if (!on.apple && !on.google) return null;
  return (
    <View style={{ gap: 12 }}>
      {on.apple ? (
        <View pointerEvents={busy ? "none" : "auto"} style={{ opacity: busy ? 0.45 : 1 }}>
          <AppleAuthentication.AppleAuthenticationButton
            key={isDark ? "dark" : "light"}
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={isDark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={size.button / 2}
            style={{ height: size.button, alignSelf: "stretch" }}
            onPress={() => void run("Apple", signInWithApple)}
          />
        </View>
      ) : null}
      {on.google ? (
        <PressScale accessibilityRole="button" accessibilityLabel="Continue with Google" accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void run("Google", signInWithGoogle)}
          style={{ minHeight: size.button, borderRadius: radius.pill, borderWidth: 1, borderColor: "#747775", backgroundColor: "#FFFFFF", paddingVertical: 8, paddingHorizontal: 22, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", alignSelf: "stretch", opacity: busy ? 0.45 : 1 }}>
          <GoogleMark />
          <Text variant="body" center style={{ color: "#1F1F1F", fontWeight: "500", flexShrink: 1 }}>Continue with Google</Text>
        </PressScale>
      ) : null}
      {on.apple && !creating ? <Text variant="small" center>Joined with your email before? Choose Share My Email with Apple, so you open the same account.</Text> : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 4 }}>
        <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
        <Text variant="small">or use your email</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
      </View>
    </View>
  );
}

/** Google's own mark, in its own colors, as its button rules ask. */
function GoogleMark() {
  return (
    <Svg width={20} height={20} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no">
      <Path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <Path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <Path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <Path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </Svg>
  );
}
