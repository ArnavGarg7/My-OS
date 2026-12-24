import { Contact } from "@/components/account/Contact";
import { PublicPage, PublicSection } from "@/components/account/PublicPage";

export const dynamic = "force-dynamic";
export const metadata = { title: "Privacy policy" };

export default function PrivacyPolicyPage() {
  return (
    <PublicPage title="Privacy policy" updated="24 December 2026">
      <PublicSection title="The short version">
        <p>
          My OS: Daily Planner keeps what you type into it so it can show it back to you. There are
          no ads and no trackers, and your data is never sold. You can delete your account, and
          everything in it, at any time from inside the app.
        </p>
      </PublicSection>

      <PublicSection title="Who runs it">
        <p>
          My OS is made and run by Arnav Garg, an independent student developer in India. Questions
          or requests about your data: <Contact />.
        </p>
      </PublicSection>

      <PublicSection title="What is kept">
        <ul>
          <li>
            <strong>Your Google sign-in email.</strong> It&rsquo;s how the app knows the account is
            yours. My OS never sees your Google password, and doesn&rsquo;t ask for access to your
            Gmail, Drive or Google Calendar.
          </li>
          <li>
            <strong>What you add.</strong> Tasks, habits, events, goals, journal entries, focus
            sessions, money and budgets, health notes such as water, sleep, weight and mood, and
            anything on other pages you switch on.
          </li>
          <li>
            <strong>Your settings.</strong> The name you choose, timezone, theme, and the hours your
            day runs.
          </li>
          <li>
            <strong>A notification token and your phone&rsquo;s model and system version</strong>,
            if you allow notifications, so reminders can reach you.
          </li>
          <li>
            <strong>Short technical logs</strong>, such as which part of the app was used, when, and
            whether it worked. They don&rsquo;t contain what you wrote. Old logs are overwritten.
          </li>
        </ul>
        <p>
          The app doesn&rsquo;t read your phone&rsquo;s location, contacts, photos, files, call
          history or advertising ID. A timetable photo you choose to upload is read once and not
          kept.
        </p>
      </PublicSection>

      <PublicSection title="What it's used for">
        <p>
          Only to run the app for you: show your data, send the reminders you set, and keep the
          service working. It isn&rsquo;t used for advertising or sold, and My OS doesn&rsquo;t use
          it to train AI.
        </p>
      </PublicSection>

      <PublicSection title="AI, only if you switch it on">
        <p>
          AI is off until you add your own key from an AI company (Google Gemini, Groq, OpenAI or
          Anthropic) in AI Settings. If you do, My OS sends that company, under your own account
          with them:
        </p>
        <ul>
          <li>
            when you use Ask AI: your message, the recent chat, and your open tasks, coming events,
            habits and goals;
          </li>
          <li>a command in the Add box that the app can&rsquo;t work out by itself;</li>
          <li>
            with a Gemini key: a timetable photo you upload, and the name of a food that isn&rsquo;t
            in the food lists.
          </li>
        </ul>
        <p>
          Your journal, health records, money, notes and vault are never sent. That company&rsquo;s
          own privacy terms apply to what it receives. Your key is stored encrypted, used only for
          you, and deleted when you remove it or delete your account.
        </p>
      </PublicSection>

      <PublicSection title="Who else is involved">
        <ul>
          <li>
            <strong>Google</strong> signs you in and delivers notifications to your phone. A
            notification includes its text, such as a task&rsquo;s title.
          </li>
          <li>
            <strong>Oracle Cloud</strong> provides the server that My OS and its database run on.
          </li>
          <li>
            <strong>USDA FoodData Central and Open Food Facts</strong> receive the words you type
            when you search for a food on the Nutrition page. They don&rsquo;t receive your name or
            email.
          </li>
        </ul>
        <p>
          If you use voice typing, your browser or phone turns the speech into text; My OS only gets
          the text.
        </p>
        <p>Data may be shared if the law requires it. It isn&rsquo;t shared with anyone else.</p>
      </PublicSection>

      <PublicSection title="How it's protected">
        <p>
          Everything travels over an encrypted connection (HTTPS). Each person&rsquo;s data is in a
          separate database. Journal entries, notes, inbox items and any AI key are also encrypted
          in storage. No system is perfectly secure, and the developer can access the server to run
          and repair it, so please don&rsquo;t store passwords or card numbers in the app.
        </p>
      </PublicSection>

      <PublicSection title="How long it's kept, and deleting it">
        <p>
          Your data stays until you delete it or your account. To delete your account, open the app
          and go to <strong>Settings, Delete my account</strong>, or use the{" "}
          <a href="/delete-account">account deletion page</a>. Your account and its database are
          removed straight away. Backups are kept on the server and, locked with a key, on the
          developer&rsquo;s own computer. Copies of a deleted account disappear as newer backups
          replace the older ones (the latest seven are kept).
        </p>
        <p>
          You can also write to <Contact /> to ask for a copy of your data or to have something
          corrected.
        </p>
      </PublicSection>

      <PublicSection title="Children">
        <p>My OS isn&rsquo;t meant for children under 13, and they shouldn&rsquo;t use it.</p>
      </PublicSection>

      <PublicSection title="Changes">
        <p>
          If this policy changes, the new version will be on this page with a new date. A change to
          how your data is used will be posted here before it takes effect.
        </p>
      </PublicSection>
    </PublicPage>
  );
}
