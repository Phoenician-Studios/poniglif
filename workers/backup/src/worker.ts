import { logSafely } from "@poniglif/logging";
import { createHandler } from "./handler";

export default createHandler(logSafely(console));
