import type { ReactNode } from 'react';
import { Logo } from './logo';

/** The screens before a shop is open: one column, with one question or one message. */
export function Front({
  title,
  above,
  children,
}: {
  title: string;
  above?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col px-5 pt-5 pb-[max(20px,env(safe-area-inset-bottom))] lg:justify-center">
      <Logo />
      {above}
      <div className="py-8">
        <h1 className="big text-[28px] leading-[1.15]">{title}</h1>
        {children}
      </div>
    </main>
  );
}
