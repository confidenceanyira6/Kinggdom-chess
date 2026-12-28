import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import VipBadge from './VipBadge';
import './premium.css';

const PLANS = [
  { tags: ['BASIC', 'PLAY'], name: 'Challenger', price: '$3.87', button: 'Subscribe Now', perks: ['Completely Ad-Free experience', 'Video game stream access', 'Standard tournament entry'] },
  { tags: ['MOST POPULAR'], name: 'Grandmaster Host', price: '$7.98', button: 'Get Host Premium', perks: ['Completely Ad-Free experience', 'Go live to an audience & stream matches', 'Host your own public/private tournaments', '1 Guest or Co-Host camera invite'] },
  { tags: ['PRO', 'ALL ACCESS'], name: 'Kinggdom Elite', price: '$14.49', button: 'Go Elite', perks: ['Completely Ad-Free experience', 'Unlimited live streaming & tournament hosting', 'Up to 3 live camera streams + Host commentary', 'Custom event prizes & giveaways', 'VIP verified member badge & priority support'] },
];

// Replaces the Premium page content with the three membership plans.
export default function Premium() {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    const place = () => {
      const page = document.querySelector('.page-content');
      const on = page?.querySelector(':scope>.page-heading h1')?.textContent === 'Kinggdom Premium';
      let node = document.querySelector<HTMLElement>('.pm');
      if (on && !node) { node = document.createElement('div'); node.className = 'pm'; page!.append(node); }
      else if (!on && node) { node.remove(); node = null; setNote(''); }
      setSlot(node);
    };
    const observer = new MutationObserver(place);
    observer.observe(document.body, { childList: true, characterData: true, subtree: true });
    place();
    return () => observer.disconnect();
  }, []);

  if (!slot) return null;
  return createPortal(<>
    <h4>KINGGDOM MEMBERSHIP</h4>
    <p className="pm-lead">Unlock ad-free experience, go live, camera games, and host tournaments.</p>
    {PLANS.map((p, i) => <article key={p.name} className={'pm-' + i}>
      <div className="pm-tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</div>
      <div className="pm-price"><b>{p.price}</b> / mo<small>or {p.price} per month</small></div>
      <h3>{p.name}</h3>
      <ul>{p.perks.map((x) => <li key={x}>{x}</li>)}</ul>
      {i === 2 && <div className="pm-badge"><VipBadge size={58} /></div>}
      <button onClick={() => setNote(`${p.name}: payments are not open yet. You have not been charged.`)}>{p.button}</button>
    </article>)}
    {note && <p className="pm-note" role="status">{note}</p>}
    <p className="pm-foot">Cancel anytime. Billed monthly in USD.</p>
  </>, slot);
}
