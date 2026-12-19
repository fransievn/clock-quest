import { readFileSync } from 'node:fs';
import { speak, words, buildIndex } from '../js/timewords.js';
const idx = buildIndex(JSON.parse(readFileSync(new URL('../audio/clips.json', import.meta.url), 'utf8')));
let fails = 0, n = 0;
function t(lang, style, h, m, ids, text) {
  n++;
  const sp = speak(lang, style, h, m).map((x) => x.clip).join(',');
  const tx = words(lang, style, h, m, idx).map((x) => x.text).join(' ');
  const ok = sp === ids && tx === text;
  if (!ok) { fails++; console.log('FAIL', lang, style, h + ':' + m, '\n  got ', sp, '|', tx, '\n  want', ids, '|', text); }
  else console.log('ok  ', lang, style, h + ':' + String(m).padStart(2, '0'), '->', tx);
}
t('en','clock',3,0,'oclock_3',"three o'clock");   t('af','clock',3,0,'oclock_3','drie-uur');
t('en','clock',3,15,'past_15,h_3','quarter past three'); t('af','clock',3,15,'past_15,h_3','kwart oor drie');
t('en','clock',3,30,'past_30,h_3','half past three');    t('af','clock',3,30,'past_30,h_4','half vier');
t('en','clock',3,45,'to_15,h_4','quarter to four');      t('af','clock',3,45,'to_15,h_4','kwart voor vier');
t('en','clock',12,30,'past_30,h_12','half past twelve'); t('af','clock',12,30,'past_30,h_1','half een');
t('en','clock',12,59,'to_1,h_1','one minute to one');    t('af','clock',12,59,'to_1,h_1','een minuut voor een');
t('en','clock',11,31,'to_29,h_12','twenty-nine minutes to twelve'); t('af','clock',11,31,'to_29,h_12','nege-en-twintig minute voor twaalf');
t('en','clock',1,1,'past_1,h_1','one minute past one');   t('af','clock',1,1,'past_1,h_1','een minuut oor een');
t('en','digital',6,7,'hs_6,m_07','six oh seven');         t('af','digital',6,7,'hs_6,m_07','ses nul sewe');
t('en','digital',10,10,'hs_10,m_10','ten ten');           t('af','digital',10,10,'hs_10,m_10','tien tien');
t('en','digital',3,0,'oclock_3',"three o'clock");
// every time, both langs/styles: all clip ids exist
let missing = 0;
for (const lang of ['en','af']) for (const st of ['clock','digital']) for (let h = 1; h <= 12; h++) for (let m = 0; m < 60; m++)
  for (const s of speak(lang, st, h, m)) if (!idx[lang][s.clip]) { missing++; if (missing < 5) console.log('missing clip', lang, s.clip); }
n++; if (missing) { fails++; console.log('FAIL missing clips', missing); } else console.log('ok   all 2880 time/lang/style combos map to existing clips');
console.log(fails ? `${fails} FAILED of ${n}` : `all ${n} passed`);
process.exit(fails ? 1 : 0);
