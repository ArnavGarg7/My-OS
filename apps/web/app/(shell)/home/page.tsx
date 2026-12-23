import { redirect } from "next/navigation";

/** Home merged into Today. Kept so old links and installed shortcuts still open the right page. */
export default function Page() {
  redirect("/today");
}
