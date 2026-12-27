/**
 * THE ADDRESS HELD FOR SOMEBODY WHO HAS NONE YET, in a file that imports nothing (channels month, run 6). It lived in the open link's service and
 * the workspace's, and the set-up by talking imported it from there. That set-up's prompt is one of the seeded prompts, so loading the prompt
 * library loaded the whole product through it, and a prompt built from the library while it was still loading (the assessment's rules for aims)
 * was built with nothing in its place. Everything reads these two from here.
 *
 * The placeholder is on a domain that cannot receive mail, and the mailer refuses it by name (the-open-link.service.ts says why).
 */
export const AN_UNCLAIMED_ADDRESS = '@unclaimed.invalid';

/** The address held for somebody known only by their number: a person a lead adds by WhatsApp number alone. Never written to. */
export const anAddressForANumberOnly = (phone: string) => `whatsapp-${phone.replace(/\D/g, '')}${AN_UNCLAIMED_ADDRESS}`;
