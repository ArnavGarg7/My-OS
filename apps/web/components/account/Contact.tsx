import { supportEmail } from "@/server/account/support";

/** The support address as a link, or a plain fallback when the server has none set. */
export function Contact() {
  const email = supportEmail();
  return email ? (
    <a href={`mailto:${email}`}>{email}</a>
  ) : (
    <>the developer contact on the app&rsquo;s Google Play page</>
  );
}
