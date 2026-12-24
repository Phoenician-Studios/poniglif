import { createDb } from "@poniglif/db";
import { getPlatform } from "./platform";

/** Only works while answering a request, so the page or route can't be static. */
export const getDb = () => createDb(getPlatform().env.DB);
