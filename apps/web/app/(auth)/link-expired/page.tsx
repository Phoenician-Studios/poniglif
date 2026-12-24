import type { Metadata } from "next";
import { AuthBox, AuthFooter } from "../../../components/account/auth-box";
import { TextLink } from "../../../components/account/text-link";
import { ButtonLink } from "../../../components/button";

export const metadata: Metadata = { title: "This link no longer works" };

const LinkExpiredPage = () => (
  <AuthBox
    title="This link no longer works"
    text="Each link works once and only for a short time. Ask for a new one and use the latest email we sent."
  >
    <ButtonLink href="/reset-password">Reset my password</ButtonLink>
    <ButtonLink href="/sign-in?message=confirm" variant="secondary">
      Confirm my email
    </ButtonLink>
    <AuthFooter>
      <TextLink href="/sign-in">Back to sign in</TextLink>
    </AuthFooter>
  </AuthBox>
);

export default LinkExpiredPage;
