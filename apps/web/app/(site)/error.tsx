"use client";

import { ErrorMessage } from "../../components/messages";

type ErrorPageProps = {
  error: unknown;
  retry: () => void;
};

/** Never shows `error`, which can hold technical details. The server logs it. */
const ErrorPage = ({ retry }: ErrorPageProps) => (
  <ErrorMessage
    text="This page didn’t load. Check your connection and try again."
    onRetry={retry}
  />
);

export default ErrorPage;
