// Turns Hindi (Devanagari) or Hinglish text into comparable Latin words.
const WORDS = {
  'उधार': 'udhaar', 'रुपये': 'rupaye', 'रुपए': 'rupaye', 'रूपये': 'rupaye', 'रुपया': 'rupaye', 'रूपए': 'rupaye',
  'लिख': 'likh', 'लिखो': 'likho', 'दो': 'do', 'दे': 'de', 'दिए': 'diye', 'दिये': 'diye', 'दिया': 'diya', 'दी': 'di',
  'आज': 'aaj', 'कल': 'kal', 'की': 'ki', 'का': 'ka', 'के': 'ke', 'को': 'ko', 'ने': 'ne', 'से': 'se', 'में': 'mein',
  'सेल': 'sale', 'बिक्री': 'bikri', 'हुई': 'hui', 'हुआ': 'hua', 'थी': 'thi', 'पैकेट': 'packet', 'किलो': 'kilo',
  'स्टॉक': 'stock', 'स्टाक': 'stock', 'ऐड': 'add', 'एड': 'add', 'करो': 'karo', 'कर': 'kar', 'जोड़ो': 'jodo', 'जोड़ें': 'jodo',
  'डालो': 'daalo', 'घटाओ': 'ghatao', 'कम': 'kam', 'कितना': 'kitna', 'कितनी': 'kitni', 'कितने': 'kitne',
  'है': 'hai', 'हैं': 'hain', 'टोटल': 'total', 'कुल': 'kul', 'बचा': 'bacha', 'बची': 'bachi', 'बचे': 'bache',
  'बाकी': 'baaki', 'नया': 'naya', 'ग्राहक': 'grahak', 'कस्टमर': 'customer', 'नहीं': 'nahi', 'नही': 'nahi', 'मत': 'mat', 'ना': 'na',
  'बेचा': 'becha', 'बेचे': 'beche', 'बेची': 'bechi', 'बिका': 'bika', 'बिके': 'bike', 'जमा': 'jama', 'चुकाया': 'chukaya',
  'चुकाए': 'chukaye', 'चुका': 'chuka', 'वापस': 'wapas', 'मिले': 'mile', 'मिला': 'mila', 'लिया': 'liya', 'लिए': 'liye',
  'पूरा': 'poora', 'मैंने': 'maine', 'हमने': 'humne', 'मांगा': 'manga', 'माँगा': 'manga', 'चाहिए': 'chahiye', 'सारा': 'saara', 'भाई': 'bhai', 'जी': 'ji', 'मैगी': 'maggi',
  'एक': 'ek', 'तीन': 'teen', 'चार': 'chaar', 'पांच': 'paanch', 'पाँच': 'paanch', 'छह': 'chhah', 'सात': 'saat',
  'आठ': 'aath', 'नौ': 'nau', 'दस': 'das', 'बीस': 'bees', 'पच्चीस': 'pachees', 'तीस': 'tees', 'चालीस': 'chalis',
  'पचास': 'pachaas', 'साठ': 'saath', 'सत्तर': 'sattar', 'अस्सी': 'assi', 'नब्बे': 'nabbe', 'सौ': 'sau',
  'हज़ार': 'hazaar', 'हजार': 'hazaar', 'लाख': 'lakh', 'डेढ़': 'dedh', 'ढाई': 'dhai',
};
const CONSONANTS = {
  क: 'k', ख: 'kh', ग: 'g', घ: 'gh', ङ: 'n', च: 'ch', छ: 'chh', ज: 'j', झ: 'jh', ञ: 'n', ट: 't', ठ: 'th', ड: 'd', ढ: 'dh', ण: 'n',
  त: 't', थ: 'th', द: 'd', ध: 'dh', न: 'n', प: 'p', फ: 'ph', ब: 'b', भ: 'bh', म: 'm', य: 'y', र: 'r', ल: 'l', व: 'v',
  श: 'sh', ष: 'sh', स: 's', ह: 'h',
};
const VOWELS = { अ: 'a', आ: 'aa', इ: 'i', ई: 'i', उ: 'u', ऊ: 'u', ए: 'e', ऐ: 'ai', ओ: 'o', औ: 'au', ऋ: 'ri' };
const SIGNS = { 'ा': 'a', 'ि': 'i', 'ी': 'i', 'ु': 'u', 'ू': 'u', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ृ': 'ri', 'ॉ': 'o' };

const stripNukta = (s) => s.normalize('NFD').replace(/़/g, '').normalize('NFC');
const DICTIONARY = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [stripNukta(k), v]));

export function transliterate(word) {
  if (DICTIONARY[word]) return DICTIONARY[word];
  const chars = [...word];
  let out = '';
  chars.forEach((ch, i) => {
    if (CONSONANTS[ch]) {
      out += CONSONANTS[ch];
      const next = chars[i + 1];
      // Add the inherent "a" unless a vowel sign / virama follows or the word ends.
      if (next && !SIGNS[next] && next !== '्') out += 'a';
    } else out += VOWELS[ch] ?? SIGNS[ch] ?? (ch === 'ं' || ch === 'ँ' ? 'n' : ch === '्' ? '' : ch);
  });
  return out;
}

export function tokenize(text) {
  return stripNukta(String(text).toLowerCase())
    .replace(/[०-९]/g, (d) => '०१२३४५६७८९'.indexOf(d))
    .replace(/(\d),(?=\d)/g, '$1')
    .replace(/₹/g, ' rupaye ')
    .replace(/\brs\.?(?=\s|\d|$)/g, ' rupaye ')
    .replace(/(\d)(?=[a-zऀ-ॿ])/g, '$1 ')
    .replace(/['’]s\b/g, '')
    .replace(/don['’]t/g, 'dont')
    .replace(/[^a-z0-9.\-ऀ-ॿ\s]/g, ' ')
    .replace(/-(?!\d)/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => (/[ऀ-ॿ]/.test(w) ? transliterate(w) : w));
}

// Loose spelling key: "Raamesh" and "Ramesh" compare equal.
export const soundKey = (word) =>
  word.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/w/g, 'v').replace(/ph/g, 'f').replace(/(.)\1+/g, '$1');
