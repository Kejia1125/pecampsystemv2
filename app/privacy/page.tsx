import { LegalPage, LegalSection } from "@/components/legal-page"

export const metadata = {
  title: "Privacy Policy | PECAMP",
  description: "Privacy Policy for the PECAMP membership portal.",
}

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="24 December 2026">
      <LegalSection title="1. Who we are">
        <p>
          This Privacy Policy explains how Persatuan Capaian Maklumat dan Pengurusan
          Pengetahuan Malaysia (PECAMP), ROS Registration Number PPM-004-10-04092007,
          collects and uses personal data in the membership portal. PECAMP handles personal
          data in accordance with the Personal Data Protection Act 2010 of Malaysia.
        </p>
      </LegalSection>

      <LegalSection title="2. Personal data we collect">
        <p>When you register, renew, or use the portal, we may collect:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Identity details, including full name, IC or passport number, date of birth, and gender</li>
          <li>Contact details, including email address and phone number</li>
          <li>Professional details, including occupation and organisation</li>
          <li>Membership details, including membership type, member ID, status, and certificate information</li>
          <li>Payment details, including amount, payment status, and uploaded proof of payment</li>
          <li>Account security details, including password hashes and password-reset or invitation tokens</li>
          <li>Portal activity, including event registrations, event applications, forum posts, messages, and notifications</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. How we use personal data">
        <p>We use personal data to:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Process membership applications, payments, approvals, and renewals</li>
          <li>Create and manage member and administrator accounts</li>
          <li>Issue certificates and payment receipts</li>
          <li>Operate events, forums, announcements, and member messaging</li>
          <li>Send service emails, including status updates, reminders, and invitations</li>
          <li>Review organisation names and keep membership records accurate</li>
          <li>Protect the portal and investigate misuse</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. Payment receipts">
        <p>
          Proof of payment is uploaded so administrators can verify bank transfers. Receipt
          files are stored for payment review, member payment history, and receipt download.
          Do not upload documents that contain unrelated sensitive information.
        </p>
      </LegalSection>

      <LegalSection title="5. Who can see your data">
        <p>
          Authorised PECAMP administrators can view membership, payment, certificate, and
          portal records needed to run the society. Other members may see limited information
          that you choose to share through forums, messages, or event participation, such as
          your name.
        </p>
        <p>
          We do not sell personal data. We may disclose information if required by law, or to
          service providers that help operate email delivery or hosting, only as needed for
          those services.
        </p>
      </LegalSection>

      <LegalSection title="6. Retention">
        <p>
          Membership records are kept while the account exists and for as long as needed for
          membership administration, payment history, certificates, and legal or audit
          purposes. If a membership expires or an account is deactivated, the record is
          retained so the member can renew and view relevant historical information. PECAMP
          may delete records when they are no longer required.
        </p>
      </LegalSection>

      <LegalSection title="7. Security">
        <p>
          Passwords are stored as hashes. Access to member and administrator areas requires
          sign-in. No online service can be guaranteed completely secure, but PECAMP takes
          reasonable steps to protect personal data against unauthorised access, loss, or
          misuse.
        </p>
      </LegalSection>

      <LegalSection title="8. Your rights">
        <p>
          Subject to the Personal Data Protection Act 2010, you may request access to your
          personal data, ask for corrections, or withdraw consent where processing depends on
          consent. Some records must be kept to administer membership, payments, or
          certificates. To make a request, contact PECAMP and provide enough information to
          identify your membership record.
        </p>
      </LegalSection>

      <LegalSection title="9. Cookies and sessions">
        <p>
          The portal uses a session cookie to keep you signed in. This cookie is needed for
          login and access control. The portal does not use advertising cookies.
        </p>
      </LegalSection>

      <LegalSection title="10. Changes">
        <p>
          PECAMP may update this policy when the membership service or legal requirements
          change. The updated version will be published on this page.
        </p>
      </LegalSection>

      <LegalSection title="11. Contact">
        <p>
          For privacy questions or personal data requests, contact PECAMP at{" "}
          <a href="mailto:info@pecamp.org" className="text-primary hover:underline">
            info@pecamp.org
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  )
}
