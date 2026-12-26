import { logSafely } from "@poniglif/logging";
import { createHandler } from "./handler";
import { JOBS, SCHEDULE } from "./jobs";

export default createHandler({
  jobs: JOBS,
  schedule: SCHEDULE,
  writeEntry: logSafely(console),
});
