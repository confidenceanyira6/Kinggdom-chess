import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import './market.css';

// An empty Market page in place of the old Events page.
export default function Market() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const place = () => {
      document.querySelectorAll('.mobile-nav span').forEach((s) => { if (s.textContent === 'Events') s.textContent = 'Market'; });
      const page = document.querySelector('.page-content');
      const show = page?.querySelector(':scope>.page-heading h1')?.textContent === 'The champion\u2019s arena';
      let node = document.querySelector<HTMLElement>('.mk');
      if (show && !node) { node = document.createElement('div'); node.className = 'mk'; page!.prepend(node); }
      else if (!show && node) { node.remove(); node = null; }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    place();
    return () => observer.disconnect();
  }, []);

  return slot ? createPortal(<><h2>Marketplace</h2><p>Nothing here yet.</p></>, slot) : null;
}
