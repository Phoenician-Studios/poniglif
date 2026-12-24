import { Notice } from "../account/notice";

type FormProblemProps = {
  outcome?: string;
};

/** Problems that aren't about one field. */
export const FormProblem = ({ outcome }: FormProblemProps) => {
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
      title="This Purchase is gone"
      text="It was removed, maybe in another window."
    />
  ) : null;
};
