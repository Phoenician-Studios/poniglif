import type { Metadata } from "next";
import { ResetPassword } from "../../../components/account/reset-password";
import { getSignInOptions } from "../../../server/app-auth";

export const metadata: Metadata = { title: "Reset your password" };

const ResetPasswordPage = async () => {
  const { siteKey } = await getSignInOptions();
  return <ResetPassword siteKey={siteKey} />;
};

export default ResetPasswordPage;
