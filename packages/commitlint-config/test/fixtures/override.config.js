export default {
  extends: ["@publira/commitlint-config"],
  plugins: [
    { rules: { "local/no-wip": ({ subject }) => [subject !== "wip"] } },
  ],
  rules: {
    "local/no-wip": [2, "always"],
    "type-enum": [2, "always", ["feat", "fix", "content"]],
  },
};
