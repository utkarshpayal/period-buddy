import "react-native";

declare module "react-native" {
  interface TextProps {
    /** Words a person wrote (names, posts, chat): drawn as they are, never translated (lib/react-native-shim.tsx). */
    userText?: boolean;
  }
}
