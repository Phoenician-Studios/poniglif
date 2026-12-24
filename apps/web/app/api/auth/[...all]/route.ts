import { getAuth } from "../../../../server/app-auth";

/** Everything the sign-in forms and Google send. Better Auth answers it. */
const answer = async (request: Request): Promise<Response> => {
  const { auth } = await getAuth();
  return auth.handler(request);
};

export { answer as GET, answer as POST };
