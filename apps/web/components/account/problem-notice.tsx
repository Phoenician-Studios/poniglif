import { Notice } from "./notice";
import type { Problem } from "./request";
import { TextButton, TextLink } from "./text-link";

type ProblemNoticeProps = {
  problem: Exclude<Problem, "unconfirmed" | "wrong-password">;
};

/** Problems that mean the same on every form. */
export const ProblemNotice = ({ problem }: ProblemNoticeProps) => {
  switch (problem) {
    case "bot":
      return (
        <Notice
          isProblem
          title="We couldn’t check that you’re a person"
          text="Refresh the page and try again. If you block scripts, allow them for this page."
          action={
            <TextButton onClick={() => window.location.reload()}>
              Refresh the page
            </TextButton>
          }
        />
      );
    case "too-many":
      return (
        <Notice
          isProblem
          title="Wait a few minutes"
          text="There were too many tries. Your account is safe."
        />
      );
    case "not-sent":
      return (
        <Notice
          isProblem
          title="We couldn’t send the email"
          text="Nothing is wrong with your address. Try again in a minute."
        />
      );
    case "old-link":
      return (
        <Notice
          isProblem
          title="This link no longer works"
          text="Each link works once and only for a short time."
          action={<TextLink href="/reset-password">Get a new link</TextLink>}
        />
      );
    case "old-session":
    case "failed":
      return (
        <Notice
          isProblem
          title="That didn’t work"
          text="Check your connection and try again."
        />
      );
    default:
      return problem satisfies never;
  }
};
