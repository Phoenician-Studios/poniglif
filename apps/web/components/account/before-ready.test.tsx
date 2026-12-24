// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { ConnectGoogle, DeleteAccount, SignOut } from "./account-actions";
import { GoogleSignIn } from "./google-button";

it.each([
  ["Sign out", <SignOut key="" />],
  ["Connect Google", <ConnectGoogle key="" />],
  ["Continue with Google", <GoogleSignIn key="" returnTo="/collection" />],
])("%s can't be pressed before its scripts run", (_, button) => {
  expect(renderToString(button)).toMatch(/<button[^>]* disabled=""/);
});

it("nobody can type DELETE before its scripts run, because it would be lost", () => {
  expect(renderToString(<DeleteAccount />)).toMatch(/<input[^>]* disabled=""/);
});
