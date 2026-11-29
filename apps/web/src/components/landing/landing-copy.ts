export type LandingLang = 'ar' | 'en';
export type ScenarioId = 'confirmed' | 'suspicious' | 'waiting';

export interface ReconcilerScenario {
  id: ScenarioId;
  tabLabel: string;
  statusLabel: string;
  statusTone: 'emerald' | 'crimson' | 'amber';
  amount: string;
  method: string;
  reference: string;
  sender: string;
  confidence: string;
  smsLabel: string;
  smsBody: string;
  decisionTitle: string;
  decisionDetail: string;
  whatsappReply: string;
}

export interface LandingCopy {
  dir: 'rtl' | 'ltr';
  brand: string;
  skipToMain: string;
  nav: {
    howItWorks: string;
    fraudGuard: string;
    channels: string;
    pricing: string;
    login: string;
    primaryAuth: string;
    primaryGuest: string;
    openMenu: string;
    switchThemeLight: string;
    switchThemeDark: string;
    switchLangLabel: string;
    switchLangTarget: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    secondaryCta: string;
    railsLabel: string;
    rails: string[];
  };
  reconciler: {
    frameTitle: string;
    tabListLabel: string;
    extractedAmountLabel: string;
    receiptTitle: string;
    confidencePrefix: string;
    methodLabel: string;
    refLabel: string;
    senderLabel: string;
    replyHeader: string;
    instantLabel: string;
    scenarios: ReconcilerScenario[];
  };
  pipeline: {
    eyebrow: string;
    title: string;
    subtitle: string;
    input1Title: string;
    input1Body: string;
    input2Title: string;
    input2Body: string;
    engineTitle: string;
    engineBody: string;
    engineBullets: string[];
    lane1Title: string;
    lane1Body: string;
    lane2Title: string;
    lane2Body: string;
    lane3Title: string;
    lane3Body: string;
  };
  fraud: {
    eyebrow: string;
    title: string;
    subtitle: string;
    cards: Array<{ title: string; body: string }>;
    reportEyebrow: string;
    reportTitle: string;
    reportBadge: string;
    check1Label: string;
    check1Value: string;
    check2Label: string;
    check2Value: string;
    check3Label: string;
    check3Value: string;
    trustLabel: string;
    reportFooterLeft: string;
    reportFooterRight: string;
  };
  channels: {
    eyebrow: string;
    title: string;
    subtitle: string;
    modes: Array<{
      tag: string;
      tagEmerald?: boolean;
      title: string;
      body: string;
      fit: string;
    }>;
  };
  pricing: {
    eyebrow: string;
    title: string;
    subtitle: string;
    perMonth: string;
    popularBadge: string;
    plans: Array<{
      name: string;
      code: string;
      proofs: string;
      description: string;
      highlighted: boolean;
      items: string[];
    }>;
  };
  close: {
    title: string;
    subtitle: string;
  };
  footer: {
    tagline: string;
    location: string;
    copyright: (year: number) => string;
  };
}

export const LANDING_COPY: Record<LandingLang, LandingCopy> = {
  ar: {
    dir: 'rtl',
    brand: 'تمام',
    skipToMain: 'تخطي إلى المحتوى الرئيسي',
    nav: {
      howItWorks: 'كيف يعمل',
      fraudGuard: 'كشف التلاعب',
      channels: 'طرق الربط',
      pricing: 'الباقات',
      login: 'تسجيل الدخول',
      primaryAuth: 'فتح لوحة التحكم',
      primaryGuest: 'ابدأ تفعيل متجرك',
      openMenu: 'فتح قائمة التنقل',
      switchThemeLight: 'التبديل للوضع الفاتح',
      switchThemeDark: 'التبديل للوضع الداكن',
      switchLangLabel: 'Switch to English',
      switchLangTarget: 'EN',
    },
    hero: {
      badge: 'مصمم لمتاجر واتساب وإنستجرام في مصر',
      title: 'طابق إيصالات إنستاباي والمحافظ تلقائياً قبل ما تشحن الطلب.',
      subtitle:
        'بدل ما تراجع عشرات لقطات الشاشة وتدور في رسائل البنك كل يوم، تمام يقرأ إيصال العميل على واتساب، يطابقه مع إشعار التحويل على موبايلك، ويرد على العميل بالتأكيد خلال ثوانٍ.',
      secondaryCta: 'شاهد آلية المطابقة',
      railsLabel: 'يعمل مع وسائل التحويل اليومية في مصر:',
      rails: [
        'إنستاباي',
        'فودافون كاش',
        'أورنج كاش',
        'اتصالات كاش',
        'وي باي',
        'تحويلات البنوك المصرية',
      ],
    },
    reconciler: {
      frameTitle: 'شاشة المطابقة الحية — تمام',
      tabListLabel: 'سيناريوهات المطابقة',
      extractedAmountLabel: 'المبلغ المستخرج من لقطة الشاشة',
      receiptTitle: 'بيانات الإيصال',
      confidencePrefix: 'دقة',
      methodLabel: 'الوسيلة',
      refLabel: 'الرقم المرجعي',
      senderLabel: 'المرسل',
      replyHeader: 'الرد التلقائي على واتساب العميل',
      instantLabel: 'فوري',
      scenarios: [
        {
          id: 'confirmed',
          tabLabel: 'مطابقة فورية',
          statusLabel: 'مؤكد تلقائياً • 98%',
          statusTone: 'emerald',
          amount: '1,250.00 ج.م',
          method: 'إنستاباي',
          reference: 'IPN8492014',
          sender: 'كريم عبد الرحمن',
          confidence: '97%',
          smsLabel: 'إشعار البنك الأهلي — موبايل المتجر',
          smsBody: 'تم إضافة 1,250.00 جنيه لحسابك عبر InstaPay — رقم مرجعي IPN8492014.',
          decisionTitle: 'تطابق المبلغ والرقم المرجعي خلال 4 ثوانٍ',
          decisionDetail: 'تم ربط الإيصال بالتحويل وإضافته لإجمالي مبيعات اليوم.',
          whatsappReply: 'تمام ✅ المبلغ وصل وطلبك اتأكد، جاري التجهيز. شكراً ليك!',
        },
        {
          id: 'suspicious',
          tabLabel: 'كشف إيصال مكرر',
          statusLabel: 'مشبوه — موقوف للمراجعة',
          statusTone: 'crimson',
          amount: '890.00 ج.م',
          method: 'فودافون كاش',
          reference: 'VFC302918',
          sender: '010••••4821',
          confidence: '94%',
          smsLabel: 'فحص التكرار وبصمة الصورة (pHash)',
          smsBody: 'الرقم المرجعي VFC302918 استُخدم في طلب مؤكد بتاريخ أمس الساعة 8:14 م.',
          decisionTitle: 'تم إيقاف التأكيد التلقائي تلقائياً',
          decisionDetail: 'يُحوّل الإيصال لطابور المراجعة مع تنبيه صاحب المتجر قبل الشحن.',
          whatsappReply: 'استلمنا الصورة، بنراجع الإيصال يدوي وصاحب المحل هيتواصل معاك قريب.',
        },
        {
          id: 'waiting',
          tabLabel: 'انتظار إشعار البنك',
          statusLabel: 'في الانتظار',
          statusTone: 'amber',
          amount: '2,400.00 ج.م',
          method: 'تحويل بنكي CIB',
          reference: 'CIB774120',
          sender: 'منى طارق',
          confidence: '95%',
          smsLabel: 'بانتظار وصول إشعار التحويل',
          smsBody: 'لم تصل رسالة البنك بعد — تمام يراقب إشعارات موبايل المتجر تلقائياً.',
          decisionTitle: 'تأكيد تلقائي فور وصول الإشعار',
          decisionDetail: 'لا حاجة لمتابعة يدوية؛ بمجرد وصول رسالة البنك يتحول الطلب إلى مؤكد.',
          whatsappReply: 'استلمنا الإيصال ✅ بنتأكد من وصول المبلغ، هنرد عليك خلال دقايق.',
        },
      ],
    },
    pipeline: {
      eyebrow: 'مسار المطابقة',
      title: 'من لقطة شاشة على واتساب إلى قرار مؤكد في ثلاث خطوات.',
      subtitle:
        'يجمع تمام بين صورة الإيصال التي يرسلها العميل وإشعار التحويل الفعلي الواصل لموبايل المتجر، ليحسم كل طلب بدقة بدون مراجعة يدوية متكررة.',
      input1Title: '1. صورة الإيصال من العميل',
      input1Body:
        'يستلمها تمام مباشرة على واتساب أو بتحويل الصورة لرقم تمام، ويقرأ المبلغ والمرجع والتوقيت واسم المرسل.',
      input2Title: '2. إشعار البنك أو المحفظة',
      input2Body:
        'يلتقطه تطبيق تمام على موبايل المتجر (أو عبر لصق رسالة SMS يدوياً في اللوحة) ويحلل المبلغ والمرجع فوراً.',
      engineTitle: 'محرك تمام للمطابقة',
      engineBody:
        'يفحص تطابق المبلغ بدقة القرش، الرقم المرجعي، النافذة الزمنية، وبصمة الصورة لمنع استخدام أي إيصال مرتين.',
      engineBullets: [
        'حساب دقيق بالقروش بدون تقريب',
        'قفل ذري يمنع ربط إشعار واحد بطلبين',
        'مراقبة تلقائية لوصول الإشعارات المتأخرة',
      ],
      lane1Title: 'مؤكد — رد تلقائي للعميل',
      lane1Body: 'تأكيد فوري على واتساب وإضافة المبلغ لملخص مبيعات اليوم بتوقيت القاهرة.',
      lane2Title: 'في الانتظار — متابعة تلقائية',
      lane2Body: 'إذا وصل الإيصال قبل إشعار البنك، ينتظر تمام ويطابقه تلقائياً فور وصول الرسالة.',
      lane3Title: 'مشبوه — عزل للمراجعة اليدوية',
      lane3Body: 'تكرار الرقم المرجعي أو الصورة أو اختلاف المبلغ يُوقَف قبل الشحن دون اتهام العميل.',
    },
    fraud: {
      eyebrow: 'الحماية والضبط المالي',
      title: 'اكشف الإيصالات المكررة والمعدّلة قبل خروج الطلب للشحن.',
      subtitle:
        'التلاعب بلقطات شاشة التحويل يكلف المتاجر آلاف الجنيهات شهرياً. كل إيصال يمر عبر طبقات تحقق متعددة قبل أن يتحول إلى مؤكد.',
      cards: [
        {
          title: 'بصمة الصورة والمرجع',
          body: 'فحص SHA-256 وpHash لاكتشاف الصور المكررة أو المقصوصة، مع منع إعادة استخدام نفس الرقم المرجعي.',
        },
        {
          title: 'تقييم ثقة كل عميل',
          body: 'يرتفع مؤشر الثقة مع التحويلات المؤكدة وينخفض تلقائياً عند تسجيل أي محاولة تلاعب مرفوضة.',
        },
        {
          title: 'صور محمية بروابط مؤقتة',
          body: 'تُعرض صور الإيصالات بروابط موقّعة تنتهي خلال 5 دقائق، مع حذف تلقائي وفق مدة الاحتفاظ التي تحددها.',
        },
        {
          title: 'صلاحيات فريق وسجل تدقيق',
          body: 'وزّع الصلاحيات بين المالك والمراجع والمشاهد، مع تسجيل كل قرار تأكيد أو رفض في سجل غير قابل للتعديل.',
        },
      ],
      reportEyebrow: 'فحص أمان الإيصال',
      reportTitle: 'تقرير التحقق التلقائي',
      reportBadge: 'يتطلب مراجعة',
      check1Label: 'مطابقة المبلغ المقروء',
      check1Value: '1,450.00 ج.م ✓',
      check2Label: 'بصمة الصورة (pHash)',
      check2Value: 'صورة جديدة ✓',
      check3Label: 'فحص تكرار الرقم المرجعي',
      check3Value: 'مستخدم سابقاً ✕',
      trustLabel: 'تقييم ثقة المرسل',
      reportFooterLeft: 'الرد للعميل بهدوء دون اتهام مباشر',
      reportFooterRight: 'قرار نهائي بيد المالك',
    },
    channels: {
      eyebrow: 'مرونة الربط',
      title: 'ابدأ بدون تعقيد تقني، وتوسّع مع نمو متجرك.',
      subtitle:
        'اختر طريقة الربط المناسبة لمرحلة متجرك الحالية — يمكنك البدء في دقيقتين والانتقال لأي وضع آخر لاحقاً من لوحة التحكم.',
      modes: [
        {
          tag: 'أسرع بداية',
          tagEmerald: true,
          title: 'تحويل الصور لرقم تمام',
          body: 'لا تحتاج حساب Meta API. فقط حوّل صورة الإيصال من محادثة العميل إلى رقم تمام لتصلك نتيجة المطابقة الفورية في اللوحة.',
          fit: 'مناسب للمتاجر التي تريد البدء اليوم',
        },
        {
          tag: 'أتمتة كاملة',
          title: 'رقم واتساب API مخصص',
          body: 'ربط مباشر مع WhatsApp Cloud API لاستلام الإيصالات تلقائياً والرد على العميل بقوالب متجرك بالعامية المصرية فور التأكيد.',
          fit: 'مناسب للطلبات اليومية الكثيفة',
        },
        {
          tag: 'نفس رقمك الحالي',
          title: 'تعايش واتساب بيزنس',
          body: 'استمر في استخدام تطبيق WhatsApp Business على موبايلك مع تفعيل مطابقة تمام على نفس الرقم بدون نقل محادثاتك.',
          fit: 'مناسب لفرق خدمة العملاء اليدوية',
        },
      ],
    },
    pricing: {
      eyebrow: 'الباقات والحدود',
      title: 'باقات واضحة حسب عدد الإيصالات الشهرية.',
      subtitle:
        'تتابع استهلاكك لحظة بلحظة من صفحة الإعدادات مع تنبيه مبكر عند وصولك إلى 80% من الحد الشهري.',
      perMonth: 'إيصال / شهرياً',
      popularBadge: 'الأكثر ملاءمة للمتاجر',
      plans: [
        {
          name: 'باقة البداية',
          code: 'STARTER',
          proofs: '300',
          description: 'للمتاجر الناشئة على إنستجرام وواتساب.',
          highlighted: false,
          items: [
            '300 إيصال شهرياً',
            '450 عملية قراءة صور بالذكاء الاصطناعي',
            '150 تحليل احتياطي للرسائل النصية',
            '300 تنبيه قالب واتساب',
            'جهاز أندرويد + لصق يدوي للرسائل',
          ],
        },
        {
          name: 'باقة النمو',
          code: 'GROWTH',
          proofs: '1,500',
          description: 'للمتاجر اليومية وفِرق المبيعات على واتساب.',
          highlighted: true,
          items: [
            '1,500 إيصال شهرياً',
            '2,400 عملية قراءة صور بالذكاء الاصطناعي',
            '800 تحليل احتياطي للرسائل النصية',
            '1,600 تنبيه قالب واتساب',
            'صلاحيات فريق كاملة (مالك، مراجع، مشاهد)',
          ],
        },
        {
          name: 'باقة الأعمال',
          code: 'PRO',
          proofs: '6,000',
          description: 'للعلامات التجارية متعددة الفروع والحجم الكبير.',
          highlighted: false,
          items: [
            '6,000 إيصال شهرياً',
            '9,000 عملية قراءة صور بالذكاء الاصطناعي',
            '3,000 تحليل احتياطي للرسائل النصية',
            '6,000 تنبيه قالب واتساب',
            'تعدد أجهزة الاستقبال وسجل تدقيق كامل',
          ],
        },
      ],
    },
    close: {
      title: 'جهّز متجرك واستقبل أول مطابقة تجريبية خلال دقائق.',
      subtitle:
        'أنشئ حساب متجرك برقم الموبايل، وجرّب دورة المطابقة التجريبية مباشرة من صفحة الربط والأجهزة.',
    },
    footer: {
      tagline: 'مطابقة فورية لتحويلات إنستاباي والمحافظ الإلكترونية في مصر',
      location: 'القاهرة، مصر — تمام لمطابقة التحويلات',
      copyright: (year) => `© ${year} تمام. جميع الحقوق محفوظة.`,
    },
  },

  en: {
    dir: 'ltr',
    brand: 'Tamam',
    skipToMain: 'Skip to main content',
    nav: {
      howItWorks: 'How it works',
      fraudGuard: 'Fraud protection',
      channels: 'WhatsApp modes',
      pricing: 'Plans',
      login: 'Sign in',
      primaryAuth: 'Open dashboard',
      primaryGuest: 'Set up your store',
      openMenu: 'Toggle navigation menu',
      switchThemeLight: 'Switch to light mode',
      switchThemeDark: 'Switch to dark mode',
      switchLangLabel: 'التبديل للعربية',
      switchLangTarget: 'عربي',
    },
    hero: {
      badge: 'Built for WhatsApp & Instagram sellers in Egypt',
      title: 'Reconcile InstaPay and mobile wallet receipts before you ship.',
      subtitle:
        'Stop scrolling through screenshots and bank SMS every evening. Tamam reads your buyer’s receipt on WhatsApp, matches it against the live transfer alert on your store phone, and confirms the order in seconds.',
      secondaryCta: 'See how matching works',
      railsLabel: 'Works with Egypt’s everyday transfer rails:',
      rails: [
        'InstaPay',
        'Vodafone Cash',
        'Orange Cash',
        'Etisalat Cash',
        'WE Pay',
        'Egyptian Bank Transfers',
      ],
    },
    reconciler: {
      frameTitle: 'Live Reconciliation Queue — Tamam',
      tabListLabel: 'Reconciliation scenarios',
      extractedAmountLabel: 'Amount extracted from screenshot',
      receiptTitle: 'Receipt extraction',
      confidencePrefix: 'Confidence',
      methodLabel: 'Rail',
      refLabel: 'Reference ID',
      senderLabel: 'Sender',
      replyHeader: 'Automated WhatsApp reply to buyer',
      instantLabel: 'Instant',
      scenarios: [
        {
          id: 'confirmed',
          tabLabel: 'Instant match',
          statusLabel: 'Auto-confirmed • 98%',
          statusTone: 'emerald',
          amount: '1,250.00 EGP',
          method: 'InstaPay',
          reference: 'IPN8492014',
          sender: 'Karim Abdelrahman',
          confidence: '97%',
          smsLabel: 'NBE Alert — Store Android Phone',
          smsBody: 'Credited 1,250.00 EGP to your account via InstaPay — Ref IPN8492014.',
          decisionTitle: 'Exact amount and reference matched in 4s',
          decisionDetail: 'Linked to the transfer evidence and added to today’s Cairo ledger.',
          whatsappReply: 'Tamam ✅ Payment received and your order is confirmed. Preparing it now!',
        },
        {
          id: 'suspicious',
          tabLabel: 'Duplicate caught',
          statusLabel: 'Suspicious — Held for review',
          statusTone: 'crimson',
          amount: '890.00 EGP',
          method: 'Vodafone Cash',
          reference: 'VFC302918',
          sender: '010••••4821',
          confidence: '94%',
          smsLabel: 'Duplicate Ref & Image Fingerprint (pHash)',
          smsBody: 'Reference VFC302918 was already confirmed on an order yesterday at 8:14 PM.',
          decisionTitle: 'Auto-confirmation blocked automatically',
          decisionDetail: 'Routed to manual triage so your team reviews before dispatching.',
          whatsappReply:
            'We received your screenshot — our team is double-checking it and will follow up shortly.',
        },
        {
          id: 'waiting',
          tabLabel: 'Awaiting bank SMS',
          statusLabel: 'Waiting',
          statusTone: 'amber',
          amount: '2,400.00 EGP',
          method: 'CIB Bank Transfer',
          reference: 'CIB774120',
          sender: 'Mona Tarek',
          confidence: '95%',
          smsLabel: 'Listening for incoming transfer alert',
          smsBody: 'No bank SMS yet — Tamam keeps watching store notifications automatically.',
          decisionTitle: 'Auto-confirms the moment the SMS arrives',
          decisionDetail: 'Zero manual follow-up required; status flips to confirmed automatically.',
          whatsappReply:
            'Receipt received ✅ We’re confirming the transfer and will reply in a few minutes.',
        },
      ],
    },
    pipeline: {
      eyebrow: 'Reconciliation flow',
      title: 'From a WhatsApp screenshot to a verified order in three stages.',
      subtitle:
        'Tamam combines the receipt screenshot from your buyer with the real credit alert arriving on your shop phone, resolving every order cleanly without repetitive manual checks.',
      input1Title: '1. Buyer receipt on WhatsApp',
      input1Body:
        'Received directly on WhatsApp or forwarded to Tamam’s number. Vision extracts amount, reference, timestamp, and sender.',
      input2Title: '2. Bank or wallet credit alert',
      input2Body:
        'Captured by Tamam on your store Android device (or pasted manually from SMS) and parsed into exact piasters.',
      engineTitle: 'Tamam Matching Engine',
      engineBody:
        'Scores exact piaster totals, reference numbers, time windows, and perceptual image hashes to block reuse.',
      engineBullets: [
        'Exact integer piaster math with zero rounding drift',
        'Atomic claiming prevents one transfer confirming two orders',
        'Automatic recovery when delayed bank SMS alerts arrive',
      ],
      lane1Title: 'Confirmed — Auto-reply sent',
      lane1Body:
        'Instant WhatsApp confirmation to the buyer and automatic credit to today’s Cairo total.',
      lane2Title: 'Waiting — Passive watch',
      lane2Body:
        'If the screenshot arrives before the SMS, Tamam holds it and matches automatically once the alert lands.',
      lane3Title: 'Suspicious — Held for triage',
      lane3Body:
        'Duplicate references, cropped reuse, or amount mismatches are isolated calmly without accusing the buyer.',
    },
    fraud: {
      eyebrow: 'Financial controls',
      title: 'Catch reused and edited receipts before orders leave the warehouse.',
      subtitle:
        'Edited payment screenshots quietly drain margin from high-volume social sellers. Every proof passes layered integrity checks before confirmation.',
      cards: [
        {
          title: 'Image & reference fingerprinting',
          body: 'SHA-256 and perceptual pHash detect exact or cropped reposts while blocking any previously claimed reference ID.',
        },
        {
          title: 'Per-buyer trust score',
          body: 'Trust rises with confirmed transfers and drops automatically whenever a fraudulent proof is rejected.',
        },
        {
          title: 'Short-lived signed receipt URLs',
          body: 'Receipt images are served through 5-minute signed links and auto-purged on your chosen retention window.',
        },
        {
          title: 'Team RBAC & immutable audit log',
          body: 'Assign Owner, Moderator, or Viewer roles with every manual override permanently recorded in an append-only audit log.',
        },
      ],
      reportEyebrow: 'Receipt integrity check',
      reportTitle: 'Automated Verification Report',
      reportBadge: 'Needs review',
      check1Label: 'Extracted transfer amount',
      check1Value: '1,450.00 EGP ✓',
      check2Label: 'Image fingerprint (pHash)',
      check2Value: 'Original image ✓',
      check3Label: 'Reference reuse check',
      check3Value: 'Previously claimed ✕',
      trustLabel: 'Buyer trust score',
      reportFooterLeft: 'Calm holding reply sent to buyer',
      reportFooterRight: 'Final decision by owner',
    },
    channels: {
      eyebrow: 'Flexible onboarding',
      title: 'Start in two minutes, scale into full WhatsApp automation.',
      subtitle:
        'Pick the WhatsApp setup that fits your team today — you can upgrade modes anytime from your dashboard.',
      modes: [
        {
          tag: 'Fastest start',
          tagEmerald: true,
          title: 'Forward receipts to Tamam',
          body: 'No Meta API setup required. Forward buyer screenshots from your existing WhatsApp chat to Tamam and see instant match results.',
          fit: 'Ideal for sellers starting today',
        },
        {
          tag: 'Full automation',
          title: 'Dedicated WhatsApp Cloud API',
          body: 'Connect your official Meta Cloud API number to ingest receipts automatically and reply with your custom Arabic templates.',
          fit: 'Built for high daily order volume',
        },
        {
          tag: 'Keep your number',
          title: 'WhatsApp Business Coexistence',
          body: 'Keep using the WhatsApp Business app on your phone while running Tamam reconciliation side-by-side on the same number.',
          fit: 'Great for hands-on sales teams',
        },
      ],
    },
    pricing: {
      eyebrow: 'Plans & monthly quotas',
      title: 'Clear monthly plans built around your proof volume.',
      subtitle:
        'Track live monthly usage in Settings with automatic early alerts when your store reaches 80% of its quota.',
      perMonth: 'proofs / month',
      popularBadge: 'Most popular for stores',
      plans: [
        {
          name: 'Starter',
          code: 'STARTER',
          proofs: '300',
          description: 'For growing Instagram and WhatsApp boutiques.',
          highlighted: false,
          items: [
            '300 payment proofs / month',
            '450 AI Vision extractions',
            '150 LLM fallback SMS parses',
            '300 WhatsApp template alerts',
            'Android alert listener + manual SMS paste',
          ],
        },
        {
          name: 'Growth',
          code: 'GROWTH',
          proofs: '1,500',
          description: 'For daily e-commerce brands and sales teams.',
          highlighted: true,
          items: [
            '1,500 payment proofs / month',
            '2,400 AI Vision extractions',
            '800 LLM fallback SMS parses',
            '1,600 WhatsApp template alerts',
            'Full team RBAC (Owner, Moderator, Viewer)',
          ],
        },
        {
          name: 'Pro',
          code: 'PRO',
          proofs: '6,000',
          description: 'For multi-branch operations and high-volume sellers.',
          highlighted: false,
          items: [
            '6,000 payment proofs / month',
            '9,000 AI Vision extractions',
            '3,000 LLM fallback SMS parses',
            '6,000 WhatsApp template alerts',
            'Multiple receiver devices & full audit trail',
          ],
        },
      ],
    },
    close: {
      title: 'Connect your store and run a live test match in minutes.',
      subtitle:
        'Sign up with your Egyptian mobile number and trigger a synthetic test round-trip straight from Onboarding.',
    },
    footer: {
      tagline: 'Automated InstaPay & mobile wallet reconciliation for Egyptian sellers',
      location: 'Cairo, Egypt — Tamam Payment Reconciliation',
      copyright: (year) => `© ${year} Tamam. All rights reserved.`,
    },
  },
};
