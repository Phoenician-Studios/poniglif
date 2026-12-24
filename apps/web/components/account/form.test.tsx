// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { Form } from "./form";

it("a form can't be sent, or put a password in the address, before its scripts run", () => {
  const html = renderToString(
    <Form submit="Sign in" submitting="Signing in…" isSending={false}>
      <input name="password" />
    </Form>,
  );

  expect(html).toContain('method="post"');
  expect(html).toMatch(/<button[^>]* disabled=""/);
});
