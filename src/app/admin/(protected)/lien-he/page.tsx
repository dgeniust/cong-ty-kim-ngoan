import { ContactInbox } from "@/components/admin/contact-inbox";

export const dynamic = "force-dynamic";

/** Inbox of the public contact forms (backend `contact_messages`). */
export default function ContactMessagesAdminPage() {
  return <ContactInbox />;
}
