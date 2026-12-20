/* cert-lock.js - when the certificate is unlocked, and the few strings used where it is OFFERED (level-8 summary in quest.js,
 * Stickers in rewards.js). The certificate screen itself is certificate.js.
 *   certUnlocked() -> bool     true once level 8 (Master Tower) has been passed (medal >= 1) by the child who is playing
 * Strings: cert.see, cert.won, cert.need
 */
import { store } from './main.js';
import { addStrings } from './i18n.js';

addStrings({
  'cert.see': { en: 'See my certificate', af: 'Kyk na my sertifikaat' },
  'cert.won': { en: 'You won a certificate!', af: 'Jy het \'n sertifikaat gewen!' },
  'cert.need': { en: 'Certificate: pass level 8 to win it', af: 'Sertifikaat: slaag vlak 8 om dit te wen' },
});
export const certUnlocked = () => (((store.get('quest.levels', {}) || {})[8] || {}).medal || 0) >= 1;
