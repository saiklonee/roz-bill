'use client';

import { useState } from 'react';
import { iconShapes, type IconName } from '../lib/icon-shapes';
import { itemArt, type ItemPicture } from '../lib/item-art';
import { Busy } from './busy';
import { Choices } from './choices';
import { GlideGroup } from './glide-group';
import { Icon } from './icon';
import { ItemTile } from './item-tile';
import { Logo } from './logo';
import { Modal } from './modal';
import { toast } from './toast';

// The texts on this page are only for the people who build RozBill.
export function Parts() {
  return (
    <main className="grid lg:grid-cols-2">
      {(['light', 'dark'] as const).map((theme) => (
        <div
          key={theme}
          style={{ colorScheme: theme }}
          className="flex flex-col items-start gap-6 bg-canvas p-6 text-ink"
        >
          <Logo />
          <OneTheme theme={theme} />
        </div>
      ))}
    </main>
  );
}

function OneTheme({ theme }: { theme: string }) {
  const [tab, setTab] = useState('All');
  const [kind, setKind] = useState('packet');
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        <button className="go h-11 rounded-xl px-4 font-semibold">
          Take payment
        </button>
        <button disabled className="go h-11 rounded-xl px-4 font-semibold">
          <Busy>Saving</Busy>
        </button>
        <button
          onClick={() => setOpen(true)}
          className="raised h-11 rounded-xl px-4 font-semibold"
        >
          Open a window
        </button>
        <button
          onClick={() => toast('Saved.')}
          className="quiet h-11 rounded-xl px-4"
        >
          Show a message
        </button>
      </div>
      <GlideGroup label={`Tabs ${theme}`}>
        {['All', 'Low stock'].map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => setTab(name)}
            className="relative h-11 rounded-[10px] px-4"
          >
            {name}
          </button>
        ))}
      </GlideGroup>
      <input
        aria-label={`Field ${theme}`}
        defaultValue="A text field"
        className="field h-12 rounded-xl px-3 text-base"
      />
      <Choices
        label={`Kind ${theme}`}
        value={kind}
        onChange={setKind}
        choices={[
          { value: 'packet', name: 'Packet' },
          { value: 'sack', name: 'Sack' },
        ]}
      />
      <span className="rounded-[7px] bg-short-bg px-[9px] py-[3px] text-[13px] font-semibold text-short">
        4 left
      </span>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(itemArt) as ItemPicture[]).map((picture) => (
          <ItemTile
            key={picture}
            picture={picture}
            className="size-14 rounded-[11px]"
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(iconShapes) as IconName[]).map((name) => (
          <Icon key={name} name={name} size={24} />
        ))}
      </div>
      <div className="skeleton h-11 w-60 rounded-xl" />
      {isOpen && (
        <Modal title="A window" onClose={() => setOpen(false)}>
          <p className="text-muted">Escape or a click outside closes it.</p>
        </Modal>
      )}
    </>
  );
}
