import { Contact } from "@/components/account/Contact";
import { DeleteAccountCard } from "@/components/account/DeleteAccount";
import { PublicPage, PublicSection } from "@/components/account/PublicPage";
import { getCurrentUser } from "@/server/identity";

export const dynamic = "force-dynamic";
export const metadata = { title: "Delete your account" };

/** Google Play asks for a web address where people can delete their account without the app. */
export default async function DeleteAccountPage() {
  const identity = await getCurrentUser().catch(() => null);

  return (
    <PublicPage title="Delete your account">
      <PublicSection title="My OS: Daily Planner">
        <p>Made by Arnav Garg. You can delete your account and everything in it yourself:</p>
        {identity?.role === "member" ? (
          <>
            <p>
              You&rsquo;re signed in as <strong>{identity.email}</strong>.
            </p>
            <DeleteAccountCard />
          </>
        ) : (
          <ul>
            <li>
              <strong>In the app:</strong> open More, Settings, then Delete my account.
            </li>
            <li>
              <strong>Here:</strong>{" "}
              <a href="/sign-in?callbackUrl=/delete-account">
                sign in with the same Google account
              </a>
              , and the button will appear on this page.
            </li>
            <li>
              <strong>Can&rsquo;t sign in?</strong> Write to <Contact /> from the email address of
              the account.
            </li>
          </ul>
        )}
      </PublicSection>

      <PublicSection title="What gets deleted">
        <p>
          Your account, sign-in email, settings and notification token, and everything you added:
          tasks, habits, events, goals, journal, focus sessions, money, health and all other pages.
          This happens straight away and can&rsquo;t be undone.
        </p>
      </PublicSection>

      <PublicSection title="What stays for a while">
        <p>
          Backup copies of your data are removed the next time backups run. Your email drops out as
          older backups are replaced (the latest seven are kept), and short technical logs, which
          don&rsquo;t contain what you wrote, are overwritten over time.
        </p>
      </PublicSection>
    </PublicPage>
  );
}
