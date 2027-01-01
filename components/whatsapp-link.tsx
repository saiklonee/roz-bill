import type { ReactNode } from 'react';
import { whatsAppAddress } from '../lib/bill-message';
import { WhatsAppMark } from './brand-mark';

/** Opens WhatsApp with the text. Without a number, the person chooses the chat. */
export const WhatsAppLink = ({
  text,
  phone,
  className = '',
  children,
}: {
  text: string;
  phone?: string | null;
  className?: string;
  children: ReactNode;
}) => (
  <a
    href={whatsAppAddress(text, phone)}
    target="_blank"
    rel="noreferrer"
    className={`whatsapp touch flex min-h-12 items-center justify-center gap-2.5 rounded-xl px-4 font-semibold ${className}`}
  >
    <WhatsAppMark />
    {children}
  </a>
);
