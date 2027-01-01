'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { barcode } from '../lib/item';
import { readBarcode } from '../lib/scanner';
import { useWords } from '../lib/words';
import { Field } from './field';
import { Modal } from './modal';

/** The camera, looking for one barcode. Typing always works too. */
export function ScanWindow({
  onCode,
  onClose,
}: {
  onCode: (code: string) => void;
  onClose: () => void;
}) {
  const words = useWords();
  const video = useRef<HTMLVideoElement>(null);
  const [refused, setRefused] = useState(false);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState('');
  // The camera keeps running while the page around it renders again.
  const found = useRef(onCode);
  useEffect(() => {
    found.current = onCode;
  });

  useEffect(() => {
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setTimeout>;
    let isOver = false;

    async function look() {
      const code = await readBarcode(video.current!).catch(() => undefined);
      if (isOver) return;
      if (code) {
        // A short buzz, because the eyes are on the packet.
        navigator.vibrate?.(60);
        found.current(code);
      } else {
        timer = setTimeout(look, 120);
      }
    }

    async function start() {
      try {
        // Not there at all on a page without https.
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 } },
        });
        if (isOver) return stop();
        video.current!.srcObject = stream;
        await video.current!.play();
        void look();
      } catch {
        if (!isOver) setRefused(true);
      }
    }
    const stop = () => stream?.getTracks().forEach((track) => track.stop());

    void start();
    return () => {
      isOver = true;
      clearTimeout(timer);
      stop();
    };
  }, []);

  function submit(event: FormEvent) {
    event.preventDefault();
    // The window can stand inside the form of an item.
    event.stopPropagation();
    const code = barcode.safeParse(typed.trim());
    if (code.success) onCode(code.data);
    else setProblem(words.barcodeWrong);
  }

  return (
    <Modal title={words.scanTitle} onClose={onClose}>
      {refused ? (
        <p role="alert">{words.cameraRefused}</p>
      ) : (
        <>
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
            <video
              ref={video}
              muted
              playsInline
              className="size-full object-cover"
            />
            <span className="absolute inset-x-[12%] inset-y-[30%] rounded-xl outline-2 outline-white/90" />
          </div>
          <p className="mt-3 text-muted">{words.scanText}</p>
        </>
      )}
      <form onSubmit={submit} noValidate className="mt-5 grid gap-3">
        <Field
          label={words.typeCode}
          value={typed}
          onChange={setTyped}
          problem={problem}
          inputMode="numeric"
          autoComplete="off"
        />
        <button className="second touch h-12 rounded-xl text-center font-semibold">
          {words.useCode}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="quiet touch h-11 rounded-xl text-center text-muted"
        >
          {words.close}
        </button>
      </form>
    </Modal>
  );
}
