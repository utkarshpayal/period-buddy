// Web: Babel rewrites `import { TextInput } from "react-native"` straight to
// react-native-web's file, past lib/react-native-shim.tsx. metro.config.js sends
// it here instead, so web gets the same translated, Manrope component.
// A named import: `import *` would copy the shim's Proxy and crash in dev.
// @ts-expect-error -- the shim exports with module.exports, which TypeScript can't see
import { TextInput } from "../react-native-shim";

export default TextInput;
