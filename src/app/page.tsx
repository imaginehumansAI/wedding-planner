export const instant = false;

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn } from "@/server/session";
import Planner from "@/components/planner/Planner";

export default async function Home() {
  await io(); // the session check reads the clock, so render per request
  if (!(await isSignedIn())) redirect("/login");
  return <Planner />;
}
