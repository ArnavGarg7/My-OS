import { Contact } from "@/components/account/Contact";
import { PublicPage, PublicSection } from "@/components/account/PublicPage";

export const dynamic = "force-dynamic";
export const metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <PublicPage title="Terms" updated="24 December 2026">
      <PublicSection title="Using My OS">
        <p>
          My OS: Daily Planner is a free personal planner made by Arnav Garg, an independent student
          developer. By using it you agree to these terms.
        </p>
        <ul>
          <li>You must be 13 or older.</li>
          <li>What you put in stays yours.</li>
          <li>
            Don&rsquo;t break the law with it, try to get into other people&rsquo;s accounts, or
            overload the service.
          </li>
        </ul>
      </PublicSection>

      <PublicSection title="What to expect">
        <p>
          This is a small project offered as it is, without a guarantee that it will always be
          available or free of mistakes. Keep your own copy of anything you can&rsquo;t afford to
          lose. Accounts that harm the service or other people may be closed.
        </p>
        <p>
          The health and money pages help you keep notes. They aren&rsquo;t medical or financial
          advice.
        </p>
      </PublicSection>

      <PublicSection title="Stopping">
        <p>
          You can <a href="/delete-account">delete your account</a> at any time. If My OS ever shuts
          down, the app will say so beforehand where possible, so you can save what you need.
        </p>
      </PublicSection>

      <PublicSection title="Contact">
        <p>
          Questions: <Contact />.
        </p>
      </PublicSection>
    </PublicPage>
  );
}
