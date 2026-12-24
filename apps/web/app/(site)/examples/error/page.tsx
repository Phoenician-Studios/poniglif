"use client";

import { useState } from "react";
import { ErrorMessage } from "../../../../components/messages";
import { PageHeader } from "../../../../components/page-header";

const PRETEND_WORK_MS = 1900;

const ErrorExample = () => {
  const [hasLoaded, setHasLoaded] = useState(false);

  const loadAgain = async () => {
    await new Promise((resolve) => setTimeout(resolve, PRETEND_WORK_MS));
    setHasLoaded(true);
  };

  if (hasLoaded) {
    return (
      <PageHeader title="It worked" text="Your cards would show here now." />
    );
  }

  return (
    <ErrorMessage
      text="Your collection didn’t load. Your cards are safe. Check your connection and try again."
      onRetry={loadAgain}
    />
  );
};

export default ErrorExample;
