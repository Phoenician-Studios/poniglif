import { Notice } from "../account/notice";

type FormProblemProps = {
  outcome?: string;
  /** What the form is about. */
  subject?: string;
};

/** Problems that aren't about one field. */
export const FormProblem = ({
  outcome,
  subject = "Purchase",
}: FormProblemProps) => {
  if (outcome === "failed") {
    return (
      <Notice
        isProblem
        title="That didn’t work"
        text="Nothing was saved. Check your connection and try again."
      />
    );
  }
  return outcome === "missing" ? (
    <Notice
      isProblem
      title={`This ${subject} is gone`}
      text="It was removed, maybe in another window."
    />
  ) : null;
};
