// Web: Babel rewrites `import { TouchableOpacity } from "react-native"` straight to
// react-native-web's file, past lib/react-native-shim.tsx. metro.config.js sends
// it here instead, so web gets the same translated, Manrope component.
// A named import: `import *` would copy the shim's Proxy and crash in dev.
// @ts-expect-error -- the shim exports with module.exports, which TypeScript can't see
import { TouchableOpacity } from "../react-native-shim";

export default TouchableOpacity;
