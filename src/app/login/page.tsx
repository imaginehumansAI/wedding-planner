export const instant = false;

import { io } from "next/cache";
import { redirect } from "next/navigation";
import { isSignedIn } from "@/server/session";
import LoginForm from "./LoginForm";
import { Ornament } from "@/components/planner/Ornament";

export default async function LoginPage() {
  await io(); // the session check reads the clock, so render per request
  if (await isSignedIn()) redirect("/");
  return (
    <main className="login">
      <section className="hero">
        <Ornament />
        <h1 className="names">
          Malithi <span className="amp">&amp;</span> Timal
        </h1>
        <p className="tag">Our wedding planner</p>
        <LoginForm />
      </section>
    </main>
  );
}
