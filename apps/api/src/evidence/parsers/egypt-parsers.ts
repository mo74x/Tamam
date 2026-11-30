import { parseCairoTimestampToUtc } from '../../common/cairo-time.js';
import {
  normalizeName,
  normalizeRef,
  parseAmountToPiasters,
  toAsciiDigits,
} from '../../common/normalize.js';
import { EvidenceParser, ParsedEvidence } from './parser.interface.js';

const TIMESTAMP_PATTERN =
  /(\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}(?::\d{2})?|\d{2}[/-]\d{2}[/-]\d{4}\s+\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:AM|PM|ص|م))?|\d{2}\s+[A-Za-z]{3}\s+\d{4}\s+\d{1,2}:\d{2}\s*(?:AM|PM))/i;

const SENDER_CLAUSE_RE =
  /(?:from|من)\s+([^\n,]+?)(?:\s+(?:ref\b|RRN\b|رقم(?=\s|:)|on\b|في(?=\s))|[,\n]|$)/i;

function extractEmbeddedTime(text: string): Date | null {
  const ascii = toAsciiDigits(text);
  const match = ascii.match(TIMESTAMP_PATTERN);
  return match ? parseCairoTimestampToUtc(match[1]) : null;
}

function parseWalletCredit(text: string, parserName: string): ParsedEvidence | null {
  // Arabic wallet credit: "تم استلام مبلغ 750.00 جنيه (على محفظتك) من رقم 01012345678 ..."
  const arMatch = text.match(
    /تم\s*(?:استلام|إضافة|اضافة)\s*مبلغ\s*([\d,.٬٫]+)\s*(?:جنيه|ج\.م|EGP)(?:\s*(?:على|لحساب|في)\s*(?:محفظتك|حسابك|المحفظة))?\s*من\s*(?:رقم\s*)?(01\d{9}|[\d•*]+)(?:\s*المسجل\s*باسم\s*([^\n.]+?)(?:\s+على\s*رقم|\s+رصيدك|\s+رقم(?=\s)|\s+ref\b|$))?/i,
  );
  // English wallet credit: "You have received EGP 750.00 from 01012345678 ..."
  const enMatch = text.match(
    /received\s*(?:EGP|LE)?\s*([\d,.٬٫]+)\s*(?:EGP|LE)?\s*from\s*(01\d{9}|[^\n.,]+?)(?:\s+(?:on|at|ref|reference)\b|[.]|$)/i,
  );

  const match = arMatch ?? enMatch;
  if (!match) return null;

  const amountPiasters = parseAmountToPiasters(match[1]);
  if (!amountPiasters || amountPiasters <= 0n) return null;

  const refMatch = text.match(/(?:رقم\s*(?:العملية|مرجعي)|ref(?:erence)?)[:#\s-]*([A-Z0-9]{6,22})/i);
  const senderRaw = arMatch?.[3] ? `${arMatch[3]} ${arMatch[2]}` : match[2];

  return {
    amountPiasters,
    ref: normalizeRef(refMatch?.[1]),
    sender: normalizeName(senderRaw),
    time: extractEmbeddedTime(text),
    parserName,
    confidence: 0.98,
  };
}

function parseBankCredit(
  text: string,
  parserName: string,
  refRegex = /(?:رقم\s*(?:مرجعي|العملية)|ref(?:erence)?)[:#\s-]*([A-Z0-9]{6,22})/i,
): ParsedEvidence | null {
  // Only credit alerts (avoid card spend/debit SMS)
  const match = text.match(
    /(?:تم\s*(?:إضاف[ةه]|اضاف[ةه]|إيداع|ايداع)\s*مبلغ|credited\s+with)\s*(?:EGP|LE)?\s*([\d,.٬٫]+)\s*(?:EGP|LE|جنيه|ج\.م)?/i,
  );
  if (!match) return null;

  const amountPiasters = parseAmountToPiasters(match[1]);
  if (!amountPiasters || amountPiasters <= 0n) return null;

  const refMatch = text.match(refRegex);
  const senderMatch = text.match(SENDER_CLAUSE_RE);

  return {
    amountPiasters,
    ref: normalizeRef(refMatch?.[1]),
    sender: normalizeName(senderMatch?.[1]),
    time: extractEmbeddedTime(text),
    parserName,
    confidence: 0.95,
  };
}

const VF_CASH_ALLOWLIST = new Set(['vf-cash', 'vodafone', 'com.emeint.android.myservices']);

const ORANGE_CASH_ALLOWLIST = new Set([
  'orange cash',
  'orangecash',
  'orange-cash',
  'orange',
  'com.orange.egypt.orangecash',
  'com.orange.myorange',
]);

const ETISALAT_CASH_ALLOWLIST = new Set([
  'etisalat cash',
  'etisalat-cash',
  'etisalat',
  'e& cash',
  'e& money',
  'eand',
  'com.etisalat.etisalatcash',
  'com.etisalat.myetisalat',
]);

const WE_PAY_ALLOWLIST = new Set(['we pay', 'wepay', 'we-pay', 'com.te.wepay']);

const INSTAPAY_ALLOWLIST = new Set(['com.egyptianbanks.instapay', 'instapay', 'ipn']);

const CIB_ALLOWLIST = new Set(['cib', 'cibeg', 'com.cib.mobile']);

const NBE_ALLOWLIST = new Set(['nbe', 'alahly', 'com.nbe.mobile']);

const BANQUEMISR_ALLOWLIST = new Set([
  'banquemisr',
  'banque misr',
  'bm',
  'bm_online',
  'com.banquemisr.bmonline',
]);

const QNB_ALLOWLIST = new Set(['qnb', 'qnb alahli', 'qnbalahli', 'com.qnb.alahli']);

export class VodafoneCashParser implements EvidenceParser {
  readonly name = 'vf_cash_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && VF_CASH_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseWalletCredit(text, this.name);
  }
}

export class OrangeCashParser implements EvidenceParser {
  readonly name = 'orange_cash_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && ORANGE_CASH_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseWalletCredit(text, this.name);
  }
}

export class EtisalatCashParser implements EvidenceParser {
  readonly name = 'etisalat_cash_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && ETISALAT_CASH_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseWalletCredit(text, this.name);
  }
}

export class WePayParser implements EvidenceParser {
  readonly name = 'we_pay_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && WE_PAY_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseWalletCredit(text, this.name);
  }
}

export class InstaPayParser implements EvidenceParser {
  readonly name = 'instapay_notif_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && INSTAPAY_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    // Guard: must indicate incoming credit
    if (!/(received|credited|تم\s*استلام|تم\s*إضافة|تم\s*اضافة|وصلتك)/i.test(text)) {
      return null;
    }

    const amountMatch = text.match(
      /(?:EGP|LE|مبلغ|بمبلغ)\s*([\d,.٬٫]+)|([\d,.٬٫]+)\s*(?:EGP|LE|جنيه|ج\.م)/i,
    );
    const amountRaw = amountMatch?.[1] ?? amountMatch?.[2];
    const amountPiasters = amountRaw ? parseAmountToPiasters(amountRaw) : null;
    if (!amountPiasters || amountPiasters <= 0n) return null;

    const ipaMatch = text.match(/([a-zA-Z0-9._-]+@instapay)/i);
    const fromMatch = text.match(SENDER_CLAUSE_RE);
    const senderClause = fromMatch?.[1] ?? '';
    const phoneInFrom = senderClause.match(/\b(01\d{9})\b/)?.[1] ?? null;

    const refMatch = text.match(
      /(?:ref(?:erence)?|RRN|رقم\s*(?:مرجعي|العملية))[:#\s-]*([A-Z0-9]{8,24})/i,
    );

    const baseSender = ipaMatch?.[1] ?? fromMatch?.[1] ?? null;
    const senderCombined =
      baseSender && phoneInFrom && !baseSender.includes(phoneInFrom)
        ? `${baseSender} ${phoneInFrom}`
        : baseSender;

    return {
      amountPiasters,
      ref: normalizeRef(refMatch?.[1]),
      sender: normalizeName(senderCombined),
      time: extractEmbeddedTime(text),
      parserName: this.name,
      confidence: refMatch ? 0.99 : 0.94,
    };
  }
}

export class CibParser implements EvidenceParser {
  readonly name = 'cib_sms_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && CIB_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseBankCredit(text, this.name, /(?:ref(?:erence)?[:#\s-]*|FT)([A-Z0-9]{6,20})/i);
  }
}

export class NbeParser implements EvidenceParser {
  readonly name = 'nbe_sms_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && NBE_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseBankCredit(text, this.name);
  }
}

export class BanqueMisrParser implements EvidenceParser {
  readonly name = 'banquemisr_sms_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && BANQUEMISR_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseBankCredit(text, this.name);
  }
}

export class QnbParser implements EvidenceParser {
  readonly name = 'qnb_sms_v1';

  supports(senderApp: string | null): boolean {
    const app = (senderApp ?? '').trim().toLowerCase();
    return app.length > 0 && QNB_ALLOWLIST.has(app);
  }

  parse(text: string, _receivedAt: Date): ParsedEvidence | null {
    return parseBankCredit(text, this.name);
  }
}
