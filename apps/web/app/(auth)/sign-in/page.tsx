import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthBox, AuthFooter } from "../../../components/account/auth-box";
import { BesideCards } from "../../../components/account/beside-cards";
import { Notice } from "../../../components/account/notice";
import { safeReturnTo } from "../../../components/account/rules";
import { SignInForm } from "../../../components/account/sign-in-form";
import { TextLink } from "../../../components/account/text-link";
import { getCollector, getSignInOptions } from "../../../server/app-auth";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES = {
  "signed-out": {
    title: "You’ve been signed out",
    text: "Sign in again to carry on. Anything you saved is still there.",
  },
  "sign-in-again": {
    title: "Sign in again first",
    text: "Before you delete your account, we need to know it’s you.",
  },
  deleted: {
    title: "Your account is deleted",
    text: "Your cards, Purchases and sales are gone. Backup copies are removed within 30 days.",
  },
  google: {
    title: "Google sign-in didn’t finish",
    text: "Try again, or use your email.",
  },
  confirm: {
    title: "Sign in to get a new link",
    text: "If your email still needs confirming, we’ll offer to send the link again.",
  },
} as const;

const isMessage = (name: unknown): name is keyof typeof MESSAGES =>
  typeof name === "string" && Object.hasOwn(MESSAGES, name);

const SignInPage = async ({ searchParams }: PageProps<"/sign-in">) => {
  const { next, message } = await searchParams;
  const returnTo = safeReturnTo(next);
  if (await getCollector()) redirect(returnTo);

  return (
    <BesideCards>
      <AuthBox
        title="Sign in"
        text="See your collection and what it’s worth today."
      >
        <SignInForm {...await getSignInOptions()} returnTo={returnTo}>
          {isMessage(message) && <Notice {...MESSAGES[message]} />}
        </SignInForm>
        <div>
          <TextLink href="/reset-password">Forgot your password?</TextLink>
        </div>
        <AuthFooter>
          <span className="flex flex-wrap items-center gap-x-2">
            New here?
            <TextLink href="/create-account">Create an account</TextLink>
          </span>
          <TextLink href="/search">Search cards without an account</TextLink>
        </AuthFooter>
      </AuthBox>
    </BesideCards>
  );
};

export default SignInPage;
