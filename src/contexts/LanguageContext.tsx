import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type PortalLanguage = 'en' | 'bn';

const STORAGE_KEY = 'fibercore_portal_lang';

const TRANSLATIONS: Record<string, { en: string; bn: string }> = {
  // Top bar & global controls
  'topbar.search': { en: 'Search', bn: 'খুঁজুন' },
  'topbar.outageLive': { en: 'Outage Live', bn: 'আউটেজ লাইভ' },
  'topbar.outageShift': { en: 'Outage / Shift', bn: 'আউটেজ / শিফট' },
  'topbar.payBill': { en: 'Pay Bill (bKash / Nagad)', bn: 'বিল পে (বিকাশ / নগদ)' },
  'topbar.logout': { en: 'Logout', bn: 'লগআউট' },
  'topbar.signIn': { en: 'Sign In', bn: 'সাইন ইন' },
  'topbar.portalLogin': { en: 'Portal Login', bn: 'পোর্টাল লগইন' },
  'topbar.copyUrl': { en: 'Copy URL', bn: 'লিংক কপি' },
  'topbar.copied': { en: 'Copied', bn: 'কপি হয়েছে' },
  'topbar.allPops': { en: 'All POPs (National', bn: 'সব পপ (ন্যাশনাল' },
  'topbar.langTooltip': { en: 'Switch Language (English / বাংলা)', bn: 'ভাষা পরিবর্তন করুন (বাংলা / English)' },

  // Portal role switcher labels
  'role.system': { en: 'Head Ops', bn: 'হেড অপস' },
  'role.admin': { en: 'System Engr', bn: 'সিস্টেম ইঞ্জি.' },
  'role.noc': { en: 'NOC', bn: 'এনওসি' },
  'role.engineer': { en: 'Engineer', bn: 'ফিল্ড ইঞ্জি.' },
  'role.callcenter': { en: 'Call Center', bn: 'কল সেন্টার' },
  'role.reseller': { en: 'Reseller', bn: 'রিসেলার' },
  'role.marketing': { en: 'Marketing', bn: 'মার্কেটিং' },
  'role.client': { en: 'Client', bn: 'ক্লায়েন্ট' },

  // Mobile bottom nav
  'mob.installs': { en: 'Installs', bn: 'ইনস্টল' },
  'mob.gisMap': { en: 'GIS Map', bn: 'জিআইএস ম্যাপ' },
  'mob.lookup': { en: 'Lookup', bn: 'খুঁজুন' },
  'mob.alerts': { en: 'Alerts', bn: 'অ্যালার্ট' },
  'mob.clients': { en: 'Clients', bn: 'গ্রাহক' },
  'mob.payBill': { en: 'Pay Bill', bn: 'বিল পে' },
  'mob.search': { en: 'Search', bn: 'সার্চ' },
  'mob.routes': { en: 'Routes', bn: 'রুট' },
  'mob.leads': { en: 'Leads', bn: 'লিডস' },
  'mob.newOrder': { en: 'New Order', bn: 'নতুন অর্ডার' },
  'mob.home': { en: 'Home', bn: 'হোম' },
  'mob.support': { en: 'Support', bn: 'সাপোর্ট' },
  'mob.notices': { en: 'Notices', bn: 'নোটিশ' },
  'mob.desk': { en: 'Desk', bn: 'ডেস্ক' },
  'mob.caller': { en: 'Caller', bn: 'কলার' },
  'mob.outages': { en: 'Outages', bn: 'আউটেজ' },
  'mob.noc': { en: 'NOC', bn: 'এনওসি' },
  'mob.optical': { en: 'Optical', bn: 'অপটিক্যাল' },
  'mob.broadcast': { en: 'Broadcast', bn: 'ব্রডকাস্ট' },
  'mob.overview': { en: 'Overview', bn: 'ওভারভিউ' },
  'mob.modules': { en: 'Modules', bn: 'মডিউল' },

  // Call Center Grace Unlock & Quick Reply
  'cc.graceTitle': { en: 'Promise-to-Pay Grace Unlock & Quick Replies', bn: 'গ্রেস আনলক (২৪/৪৮ ঘণ্টা) ও কুইক রিপ্লাই' },
  'cc.graceSubtitle': {
    en: 'Auto-expiring temporary reconnect for due callers + 1-click Bangla/English SMS templates',
    bn: 'বকেয়া গ্রাহকের জন্য সাময়িক লাইন চালু ও ১-ক্লিকে বাংলা/ইংরেজি রিপ্লাই টেমপ্লেট',
  },
  'cc.unlock24': { en: '24h Grace Unlock', bn: '২৪ ঘণ্টা আনলক' },
  'cc.unlock48': { en: '48h Grace Unlock', bn: '৪৮ ঘণ্টা আনলক' },
  'cc.sendSms': { en: 'Send SMS', bn: 'এসএমএস পাঠান' },
  'cc.copyWa': { en: 'Copy for WhatsApp', bn: 'হোয়াটসঅ্যাপে কপি' },

  // Field Engineer Job Proof
  'eng.proofTab': { en: 'Job Proof & Auto-Stock', bn: 'জব প্রুফ ও অটো-স্টক' },
  'eng.proofTitle': { en: 'Field Job Completion Proof & Auto Warehouse Deduct', bn: 'ফিল্ড জব কমপ্লিশন প্রুফ ও অটো স্টক কর্তন' },
  'eng.submitProof': { en: 'Submit Proof & Deduct Stock', bn: 'জব প্রুফ জমা ও স্টক কর্তন' },

  // Client Self-Service Hub
  'cli.hubTitle': { en: 'Self-Service Control Center', bn: 'সেল্ফ-সার্ভিস কন্ট্রোল সেন্টার' },
  'cli.usageTitle': { en: 'Monthly Data Usage (Download vs Upload)', bn: 'মাসিক ডেটা ব্যবহার (ডাউনলোড বনাম আপলোড)' },
  'cli.pkgTab': { en: 'Upgrade / Pause', bn: 'প্যাকেজ পরিবর্তন / পজ' },
  'cli.wifiTab': { en: 'Home Wi-Fi Control', bn: 'হোম ওয়াই-ফাই কন্ট্রোল' },

  // Reseller Credit & Statement
  'res.creditTitle': { en: 'Credit Limit Guard, Retail Margin & Monthly Statement', bn: 'ক্রেডিট লিমিট গার্ড, রিটেইল মার্জিন ও মাসিক স্টেটমেন্ট' },
  'res.downloadPdf': { en: 'Download Monthly Statement PDF', bn: 'মাসিক স্টেটমেন্ট পিডিএফ ডাউনলোড' },

  // Head Ops Churn Radar
  'head.churnTitle': { en: 'At-Risk & Churn Radar', bn: 'ঝুঁকিপূর্ণ গ্রাহক ও চার্ন রাডার' },
  'head.sendWinback': { en: 'Send Win-Back SMS', bn: 'উইন-ব্যাক এসএমএস পাঠান' },
};

interface LanguageContextValue {
  lang: PortalLanguage;
  setLang: (next: PortalLanguage) => void;
  toggleLang: () => void;
  t: (key: string, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  toggleLang: () => {},
  t: (key, fallback) => TRANSLATIONS[key]?.en ?? fallback ?? key,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<PortalLanguage>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      return saved === 'bn' ? 'bn' : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
      document.documentElement.lang = lang === 'bn' ? 'bn' : 'en';
    } catch {
      // Ignore storage errors in restricted iframes
    }
  }, [lang]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang: (next) => setLangState(next),
      toggleLang: () => setLangState((prev) => (prev === 'en' ? 'bn' : 'en')),
      t: (key, fallback) => {
        const entry = TRANSLATIONS[key];
        if (entry) return entry[lang];
        return fallback ?? key;
      },
    }),
    [lang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
