// Replacement for "nativewind/babel" that omits react-native-worklets/plugin.
// react-native-worklets-core is a native-only package incompatible with Expo Go.
module.exports = function () {
  return {
    plugins: [
      require("react-native-css-interop/dist/babel-plugin").default,
      [
        "@babel/plugin-transform-react-jsx",
        {
          runtime: "automatic",
          importSource: "react-native-css-interop",
        },
      ],
    ],
  };
};
