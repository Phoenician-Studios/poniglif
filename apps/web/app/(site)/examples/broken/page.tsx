import { connection } from "next/server";

const BrokenExample = async () => {
  await connection(); // Break for each visitor, not while building.
  throw new Error("A made-up failure, from the examples");
};

export default BrokenExample;
