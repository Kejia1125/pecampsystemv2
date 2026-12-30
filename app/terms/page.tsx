import { LegalPage, LegalSection } from "@/components/legal-page"

export const metadata = {
  title: "Terms of Service | PECAMP",
  description: "Terms of Service for the PECAMP membership portal.",
}

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="24 December 2026">
      <LegalSection title="1. About these terms">
        <p>
          These Terms of Service govern your use of the PECAMP membership portal operated by
          Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia (PECAMP), ROS
          Registration Number PPM-004-10-04092007. By registering, signing in, or using the
          portal, you agree to these terms and to the Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection title="2. Membership">
        <p>
          Membership is open to academicians and professionals involved in information
          retrieval, knowledge management, and related fields. PECAMP may approve or reject
          an application after payment verification. If an application is rejected, the
          applicant will be notified of the reason.
        </p>
        <p>The portal currently offers these membership types:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Lifetime Membership — RM 300</li>
          <li>Ordinary Membership (Annual) — RM 150</li>
          <li>Student Membership (Annual) — RM 50</li>
          <li>Organisation Membership (Annual) — RM 300</li>
          <li>Fellowship — invited by PECAMP, with no registration fee</li>
        </ul>
      </LegalSection>

      <LegalSection title="3. Application and payment">
        <p>
          To apply, you must provide accurate personal and membership details, create a
          password, and upload proof of payment. Fees are paid by bank transfer to:
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Account name: Persatuan Capaian Maklumat dan Pengurusan Pengetahuan Malaysia (PECAMP)</li>
          <li>Bank: CIMB Islamic</li>
          <li>Account number: 86-0045116-9</li>
        </ul>
        <p>
          Accepted proof files are PDF, JPG, or PNG, up to 5 MB. An administrator must verify
          the payment before the membership application can be approved. Membership is not
          active until approval is completed.
        </p>
      </LegalSection>

      <LegalSection title="4. Membership period and renewal">
        <p>
          Annual memberships expire one year after the approval date. Lifetime and fellowship
          memberships do not expire. Annual members may renew through the member portal by
          submitting a renewal payment and proof of payment. After a renewal payment is verified, the
          membership period is extended.
        </p>
        <p>
          If a membership expires or an account is deactivated, the member record is retained.
          Access is limited to renewal and relevant historical information, such as payment
          history and issued certificates. Event registration, event proposals, forum
          participation, and member messaging require an active membership.
        </p>
      </LegalSection>

      <LegalSection title="5. Your account">
        <p>
          You are responsible for keeping your login details confidential and for activity
          under your account. New or changed passwords must be at least 8 characters and
          include uppercase letters, lowercase letters, and special characters. Tell PECAMP
          promptly if you believe your account has been used without permission.
        </p>
      </LegalSection>

      <LegalSection title="6. Use of the portal">
        <p>You agree to use the portal only for lawful membership purposes. You must not:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Provide false identity, payment, or organisation information</li>
          <li>Share another person&apos;s account or access the portal without authority</li>
          <li>Post unlawful, abusive, or misleading content in forums or messages</li>
          <li>Interfere with the portal, its security, or other members&apos; use of it</li>
        </ul>
        <p>
          PECAMP may review applications, payments, organisation names, event proposals,
          certificates, and member content, and may refuse or remove content that breaches
          these terms.
        </p>
      </LegalSection>

      <LegalSection title="7. Certificates and receipts">
        <p>
          After approval, PECAMP may issue a membership certificate. Members may view and
          download issued certificates and payment receipts from the portal. Certificate
          details are based on the approved membership record and the current certificate
          template.
        </p>
      </LegalSection>

      <LegalSection title="8. Communications">
        <p>
          PECAMP may send automated emails about application status, payment verification,
          approval or rejection, password reset, invitations, renewal reminders, and important
          announcements. These messages are part of operating the membership service.
        </p>
      </LegalSection>

      <LegalSection title="9. Suspension and records">
        <p>
          PECAMP may deactivate an account if membership rules are breached or if continued
          access is no longer appropriate. Deactivation does not automatically delete the
          member record. Historical membership, payment, and certificate information may be
          kept as described in the Privacy Policy.
        </p>
      </LegalSection>

      <LegalSection title="10. Changes">
        <p>
          PECAMP may update these terms when the membership service changes. The updated
          version will be published on this page. Continued use of the portal after an update
          means you accept the revised terms.
        </p>
      </LegalSection>

      <LegalSection title="11. Contact">
        <p>
          For questions about these terms or your membership, contact PECAMP at{" "}
          <a href="mailto:info@pecamp.org" className="text-primary hover:underline">
            info@pecamp.org
          </a>
          .
        </p>
      </LegalSection>
    </LegalPage>
  )
}
