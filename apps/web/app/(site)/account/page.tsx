import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import {
  ConnectGoogle,
  DeleteAccount,
  SignOut,
} from "../../../components/account/account-actions";
import { Notice } from "../../../components/account/notice";
import { TextLink } from "../../../components/account/text-link";
import { PageHeader } from "../../../components/page-header";
import { getAuth, requireCollector } from "../../../server/app-auth";

export const metadata: Metadata = { title: "Your account" };

const describeCards = (count: number) => {
  if (count === 0) return "your cards";
  return count === 1 ? "your 1 card" : `your ${count} cards`;
};

const AccountPage = async ({ searchParams }: PageProps<"/account">) => {
  const { email, collection } = await requireCollector("/account");
  const { error } = await searchParams;
  const { auth, settings } = await getAuth();
  const [accounts, cardCount] = await Promise.all([
    auth.api.listUserAccounts({ headers: await headers() }),
    collection.countCards(),
  ]);
  const signsInWith = (provider: string) =>
    accounts.some(({ providerId }) => providerId === provider);
  const hasGoogle = signsInWith("google");
  const hasPassword = signsInWith("credential");

  return (
    <>
      <PageHeader title="Your account" />
      <div className="page-width grid items-start gap-4.5 pt-5 md:grid-cols-2 md:gap-7 md:pt-7.5">
        <Box>
          {error && (
            <Notice
              isProblem
              title="We couldn’t connect Google"
              text="Choose the Google account that has the same email address as this one."
            />
          )}
          <div>
            <p className="text-[15px] text-ink-muted">Email</p>
            <p className="text-[19px] font-extrabold wrap-anywhere">{email}</p>
          </div>
          <div>
            <BoxHeading>Ways to sign in</BoxHeading>
            <ul className="divide-y-2 divide-panel">
              {(hasGoogle || settings.google) && (
                <SignInWay
                  name="Google"
                  status={hasGoogle ? "Connected" : "Not connected"}
                >
                  {!hasGoogle && <ConnectGoogle />}
                </SignInWay>
              )}
              <SignInWay
                name="Password"
                status={hasPassword ? "Set" : "Not set"}
              >
                <TextLink href="/reset-password">
                  {hasPassword ? "Change password" : "Set a password"}
                </TextLink>
              </SignInWay>
            </ul>
          </div>
          <SignOut />
        </Box>
        <Box>
          <BoxHeading>Delete account</BoxHeading>
          <p>
            This deletes your account, {describeCards(cardCount)} and every
            Purchase and sale you recorded. It can’t be undone. Backup copies
            are removed within 30 days.
          </p>
          <DeleteAccount />
        </Box>
      </div>
    </>
  );
};

type BoxProps = {
  children: ReactNode;
};

const Box = ({ children }: BoxProps) => (
  <section className="grid min-w-0 animate-rise gap-4.5 rounded-box bg-surface px-5 py-6 md:px-8 md:py-7.5">
    {children}
  </section>
);

const BoxHeading = ({ children }: BoxProps) => (
  <h2 className="display text-[21px] md:text-2xl">{children}</h2>
);

type SignInWayProps = {
  name: string;
  status: string;
  children: ReactNode;
};

const SignInWay = ({ name, status, children }: SignInWayProps) => (
  <li className="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-1 py-3.5">
    <div>
      <p className="font-extrabold">{name}</p>
      <p className="text-[15px] text-ink-muted">{status}</p>
    </div>
    {children}
  </li>
);

export default AccountPage;
