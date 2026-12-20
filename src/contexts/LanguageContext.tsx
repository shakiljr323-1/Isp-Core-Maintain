import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type PortalLanguage = 'en' | 'bn';

const STORAGE_KEY = 'fibercore_portal_lang';
const PUBLIC_LOCALE_STORAGE_KEY = 'fibercore_public_locale_v1';
const LOCALE_CHANGE_EVENT = 'alobd-locale-change';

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
  'topbar.allPops': { en: 'All POPs (National)', bn: 'সব পপ (ন্যাশনাল)' },
  'topbar.allPopsPrefix': { en: 'All POPs (National', bn: 'সব পপ (ন্যাশনাল' },
  'topbar.route': { en: 'Route', bn: 'রুট' },
  'topbar.deckPdf': { en: 'Deck PDF', bn: 'প্রেজেন্টেশন PDF' },
  'topbar.orderLicense': { en: 'Order License', bn: 'লাইসেন্স অর্ডার' },
  'topbar.langTooltip': { en: 'Switch Language (English / বাংলা)', bn: 'ভাষা পরিবর্তন করুন (বাংলা / English)' },

  // Portal role switcher labels
  'role.system': { en: 'Head Ops', bn: 'হেড অপস' },
  'role.admin': { en: 'System Engr', bn: 'সিস্টেম ইঞ্জি.' },
  'role.noc': { en: 'NOC', bn: 'এনওসি' },
  'role.engineer': { en: 'Engineer', bn: 'ফিল্ড ইঞ্জি.' },
  'role.callcenter': { en: 'Call Center', bn: 'কল সেন্টার' },
  'role.reseller': { en: 'Reseller', bn: 'রিসেলার' },
  'role.marketing': { en: 'Marketing', bn: 'মার্কেটিং' },
  'role.accounts': { en: 'Accounts', bn: 'অ্যাকাউন্টস' },
  'role.client': { en: 'Client', bn: 'ক্লায়েন্ট' },

  // Sidebar chrome
  'sidebar.filterPlaceholder': { en: 'Filter modules...', bn: 'মডিউল খুঁজুন...' },
  'sidebar.pinnedShortcuts': { en: 'PINNED SHORTCUTS', bn: 'পিন করা শর্টকাট' },
  'sidebar.noMatch': { en: 'No module matches', bn: 'কোনো মডিউল পাওয়া যায়নি:' },
  'sidebar.expand': { en: 'Expand sidebar', bn: 'সাইডবার বড় করুন' },
  'sidebar.collapse': { en: 'Collapse sidebar', bn: 'সাইডবার ছোট করুন' },
  'sidebar.pin': { en: 'Pin to top', bn: 'উপরে পিন করুন' },
  'sidebar.unpin': { en: 'Unpin shortcut', bn: 'আনপিন করুন' },
  'sidebar.role.system': { en: 'Head Operations', bn: 'হেড অপারেশনস' },
  'sidebar.role.admin': { en: 'System Engineer', bn: 'সিস্টেম ইঞ্জিনিয়ার' },
  'sidebar.role.noc': { en: 'NOC Operations', bn: 'এনওসি অপারেশনস' },
  'sidebar.role.engineer': { en: 'Field Engineer', bn: 'ফিল্ড ইঞ্জিনিয়ার' },
  'sidebar.role.accounts': { en: 'Accounts & Finance', bn: 'অ্যাকাউন্টস ও ফাইন্যান্স' },
  'sidebar.role.callcenter': { en: 'Call Center Desk', bn: 'কল সেন্টার ডেস্ক' },
  'sidebar.role.reseller': { en: 'Zone Reseller', bn: 'জোন রিসেলার' },
  'sidebar.role.marketingLeader': { en: 'Marketing Team Leader', bn: 'মার্কেটিং টিম লিডার' },
  'sidebar.role.marketingOfficer': { en: 'Field Marketing Exec', bn: 'ফিল্ড মার্কেটিং এক্সিকিউটিভ' },
  'sidebar.role.client': { en: 'Client Selfcare', bn: 'ক্লায়েন্ট সেল্ফকেয়ার' },
  'sidebar.role.bill-collector': { en: 'Field Bill Collector', bn: 'ফিল্ড বিল কালেক্টর' },
  'sidebar.role.accounts-officer': { en: 'Accounts & Billing Officer', bn: 'অ্যাকাউন্টস ও বিলিং অফিসার' },
  'sidebar.role.store-keeper': { en: 'Store & Inventory Keeper', bn: 'স্টোর ও ইনভেন্টরি কিপার' },
  'sidebar.role.media-operator': { en: 'Media & IPTV Operator', bn: 'মিডিয়া ও IPTV অপারেটর' },
  'sidebar.role.compliance-auditor': { en: 'BTRC & Security Auditor', bn: 'BTRC ও সিকিউরিটি অডিটর' },
  'sidebar.role.hr-payroll-admin': { en: 'HR & Attendance Admin', bn: 'HR ও অ্যাটেনডেন্স অ্যাডমিন' },

  // Sidebar group headers
  'nav.group.top': { en: 'TOP / NOC OVERVIEW', bn: 'টপ / এনওসি ওভারভিউ' },
  'nav.group.fttx-services': { en: 'FTTx SERVICES', bn: 'FTTx সার্ভিসসমূহ' },
  'nav.group.nisp-core': { en: 'NISP CORE & CARRIER', bn: 'NISP কোর ও ক্যারিয়ার' },
  'nav.group.marketing-crm': { en: 'POP MARKETING & SALES', bn: 'পপ মার্কেটিং ও সেলস' },
  'nav.group.sdt': { en: 'SDT / ZONE & MAC', bn: 'SDT / জোন ও MAC' },
  'nav.group.home': { en: 'HOME / SOHO', bn: 'হোম / SOHO' },
  'nav.group.tickets': { en: 'TICKETS', bn: 'টিকেট ও সাপোর্ট' },
  'nav.group.sms': { en: 'SMS', bn: 'এসএমএস' },
  'nav.group.users': { en: 'USERS & RBAC', bn: 'ইউজার ও RBAC' },
  'nav.group.reports': { en: 'REPORTS & FINANCE ERP', bn: 'রিপোর্ট ও ফাইন্যান্স ERP' },
  'nav.group.client-portal': { en: 'SELFCARE PORTAL', bn: 'সেল্ফকেয়ার পোর্টাল' },
  'nav.group.settings': { en: 'SETTINGS', bn: 'সেটিংস' },

  // Sidebar module items — Top / NOC Overview
  'nav.item.dashboard': { en: 'Dashboard', bn: 'ড্যাশবোর্ড' },
  'nav.item.mac-corporate-hub': { en: 'MAC & Corporate Division Hub', bn: 'MAC ও কর্পোরেট ডিভিশন হাব' },
  'nav.item.national-commercial-suite': { en: 'National ISP Commercial Suite', bn: 'ন্যাশনাল ISP কমার্শিয়াল সুইট' },
  'nav.item.corporate-b2b-portal': { en: 'B2B Corporate MRTG & SLA', bn: 'B2B কর্পোরেট MRTG ও SLA' },
  'nav.item.pop-zone-matrix': { en: 'POP & Zone Summary Matrix', bn: 'পপ ও জোন সামারি ম্যাট্রিক্স' },
  'nav.item.subscriber-directory': { en: 'Subscriber & Client Directory', bn: 'গ্রাহক ও ক্লায়েন্ট ডিরেক্টরি' },
  'nav.item.express-migration': { en: 'Express ISP Migration Wizard', bn: 'এক্সপ্রেস ISP মাইগ্রেশন উইজার্ড' },
  'nav.item.multi-pop-hub': { en: 'National Multi-POP Hub', bn: 'ন্যাশনাল মাল্টি-পপ হাব' },
  'nav.item.free-advanced-suite': { en: 'Free Pro NOC & Toolkit', bn: 'ফ্রি প্রো এনওসি ও টুলকিট' },
  'nav.item.growth-ops-suite': { en: 'Smart Ops & Feature Switches', bn: 'স্মার্ট অপস ও ফিচার সুইচ' },
  'nav.item.carrier-noc-suite': { en: 'Carrier DDoS, IPAM & Energy', bn: 'ক্যারিয়ার DDoS, IPAM ও এনার্জি' },
  'nav.item.telco-advanced-suite': { en: 'Telco BTRC, OTDR, RPKI & RMA', bn: 'টেলকো BTRC, OTDR, RPKI ও RMA' },
  'nav.item.optical-toolkit': { en: 'Field Optical Calculator', bn: 'ফিল্ড অপটিক্যাল ক্যালকুলেটর' },
  'nav.item.isp-academy': { en: 'ISP Academy & Lab Hub', bn: 'ISP একাডেমি ও ল্যাব হাব' },
  'nav.item.network-status': { en: 'Live POP Status & Notices', bn: 'লাইভ পপ স্ট্যাটাস ও নোটিশ' },
  'nav.item.pending-installs': { en: 'Pending Marketing Installs', bn: 'পেন্ডিং মার্কেটিং ইনস্টল' },
  'nav.item.callcenter-desk': { en: 'Call Center Desk', bn: 'কল সেন্টার ডেস্ক' },
  'nav.item.sip-callcenter-ai': { en: 'SIP Bengali AI & WA Dispatch', bn: 'SIP বাংলা AI ও WA ডিসপ্যাচ' },
  'nav.item.iptsp-manager': { en: 'IPTSP / 096xx IP Call Manager', bn: 'IPTSP / 096xx কল ম্যানেজার' },
  'nav.item.office-cctv': { en: 'Office Live CCTV & Archive', bn: 'অফিস লাইভ CCTV ও আর্কাইভ' },
  'nav.item.topology': { en: '3D Network & Fiber Map', bn: '৩ডি নেটওয়ার্ক ও ফাইবার ম্যাপ' },
  'nav.item.optical': { en: 'OLT & ONU Optical Monitor', bn: 'OLT ও ONU অপটিক্যাল মনিটর' },
  'nav.item.onu-discovery': { en: 'Auto ONU ZTP (Reseller / MAC)', bn: 'অটো ONU ZTP (রিসেলার / MAC)' },
  'nav.item.login-msg': { en: 'Login Msg', bn: 'লগইন মেসেজ' },
  'nav.item.company-presentation': { en: 'Company Services & Pitch Deck', bn: 'কোম্পানি সার্ভিস ও প্রেজেন্টেশন' },
  'nav.item.online-users': { en: 'Online Users (All)', bn: 'অনলাইন ইউজার (সকল)' },
  'nav.item.users-interface': { en: 'Users by Interface', bn: 'ইন্টারফেস অনুযায়ী ইউজার' },
  'nav.item.mikrotik-router-pool': { en: 'MikroTik Router Pool', bn: 'MikroTik রাউটার পুল' },
  'nav.item.mikrotik-backups': { en: 'MikroTik AES-256 Backups', bn: 'MikroTik AES-256 ব্যাকআপ' },
  'nav.item.bandwidth-shaper': { en: 'Smart Bandwidth & Cache Shaper', bn: 'স্মার্ট ব্যান্ডউইথ ও ক্যাশ শেপার' },
  'nav.item.bgp-peering': { en: 'BGP Looking Glass & Failover', bn: 'BGP লুকিং গ্লাস ও ফেইলওভার' },
  'nav.item.core-bng-zones': { en: 'Core BNG & Zone Mapping', bn: 'কোর BNG ও জোন ম্যাপিং' },
  'nav.item.media-server-admin': { en: 'FTP Movie & Live TV Server', bn: 'FTP মুভি ও লাইভ টিভি সার্ভার' },

  // Sidebar module items — FTTx Services
  'nav.item.fttx-suite': { en: 'FTTx Planning & Field Suite', bn: 'FTTx প্ল্যানিং ও ফিল্ড সুইট' },
  'nav.item.dark-fiber': { en: 'Dark Fiber & Core Leasing', bn: 'ডার্ক ফাইবার ও কোর লিজিং' },
  'nav.item.colocation': { en: 'PoP Colocation & 42U Racks', bn: 'পপ কোলোকেশন ও ৪২U র‍্যাক' },
  'nav.item.wholesale-bandwidth': { en: 'Wholesale & Sub-ISP Bandwidth', bn: 'হোলসেল ও সাব-ISP ব্যান্ডউইথ' },
  'nav.item.capacity-pool': { en: 'Upstream IIG & Cache Pool', bn: 'আপস্ট্রিম IIG ও ক্যাশ পুল' },
  'nav.item.corporate-dia': { en: 'Corporate DIA & Feasibility', bn: 'কর্পোরেট DIA ও ফিজিবিলিটি' },
  'nav.item.ip-compliance': { en: 'IP Allocation & BTRC Vault', bn: 'IP বরাদ্দ ও BTRC ভল্ট' },
  'nav.item.sla-contracts': { en: 'SLA, Contracts & Renewals', bn: 'SLA, চুক্তি ও রিনিউয়াল' },
  'nav.item.field-dispatch': { en: 'Fiber Cut Dispatch & Job Sheet', bn: 'ফাইবার কাট ডিসপ্যাচ ও জব শিট' },

  // Sidebar module items — NISP Core & Carrier
  'nav.item.submarine-cable': { en: 'Submarine Cable & MNC (Extra)', bn: 'সাবমেরিন ক্যাবল ও MNC (এক্সট্রা)' },
  'nav.item.iig-cms': { en: 'IIG Packages, PoPs & Quotes', bn: 'IIG প্যাকেজ, পপ ও কোট' },
  'nav.item.national-backbone': { en: 'National Backbone & NTTN', bn: 'ন্যাশনাল ব্যাকবোন ও NTTN' },
  'nav.item.dark-fiber-lease': { en: 'Dark Fiber Leases (NISP)', bn: 'ডার্ক ফাইবার লিজ (NISP)' },
  'nav.item.corporate-tunnels': { en: 'Corporate Data Tunnels (L2/MPLS)', bn: 'কর্পোরেট ডেটা টানেল (L2/MPLS)' },
  'nav.item.wholesale-isp': { en: 'Wholesale Partners (NISP)', bn: 'হোলসেল পার্টনার (NISP)' },
  'nav.item.btrc-ipdr': { en: 'BTRC IPDR & Carrier Audit', bn: 'BTRC IPDR ও ক্যারিয়ার অডিট' },
  'nav.item.nat-log-server': { en: 'NAT Log Server & IP Tracer', bn: 'NAT লগ সার্ভার ও IP ট্রেসার' },
  'nav.item.firewall-ddos-manager': { en: 'Firewall & DDoS Manager', bn: 'ফায়ারওয়াল ও DDoS ম্যানেজার' },
  'nav.item.powerdns-rpz': { en: 'PowerDNS + RPZ Manager', bn: 'PowerDNS + RPZ ম্যানেজার' },
  'nav.item.libreqos-qoe': { en: 'LibreQoS & Bufferbloat QoE', bn: 'LibreQoS ও বাফারব্লোট QoE' },
  'nav.item.radius-coa-manager': { en: 'RADIUS CoA & Walled-Garden', bn: 'RADIUS CoA ও ওয়াল্ড-গার্ডেন' },
  'nav.item.capacity-forecaster': { en: 'Predictive Capacity Forecaster', bn: 'ক্যাপাসিটি ফোরকাস্টার' },
  'nav.item.pop-power-predictive': { en: 'POP Power & Predictive dBm', bn: 'পপ পাওয়ার ও প্রেডিক্টিভ dBm' },

  // Sidebar module items — Marketing & Sales
  'nav.item.onboarding-order': { en: 'New Connection Order', bn: 'নতুন সংযোগ অর্ডার' },
  'nav.item.corporate-quotation': { en: 'Corporate Quotation PDF', bn: 'কর্পোরেট কোটেশন PDF' },
  'nav.item.marketing-routes': { en: 'GPS Check-In & Routes', bn: 'GPS চেক-ইন ও রুট' },
  'nav.item.marketing-leads': { en: 'Leads & CSV Upload', bn: 'লিডস ও CSV আপলোড' },
  'nav.item.marketing-sms': { en: 'Month-End Bulk SMS', bn: 'মাস-শেষ বাল্ক SMS' },
  'nav.item.marketing-analytics': { en: 'Funnel & Leaderboard', bn: 'ফানেল ও লিডারবোর্ড' },

  // Sidebar module items — SDT / Zone & MAC
  'nav.item.reseller-list': { en: 'MAC Resellers & Wallets', bn: 'MAC রিসেলার ও ওয়ালেট' },
  'nav.item.reseller-payments': { en: 'Customer Payments (Zone)', bn: 'গ্রাহক পেমেন্ট (জোন)' },

  // Sidebar module items — Home / SOHO
  'nav.item.add-customer': { en: 'Add Customer', bn: 'নতুন গ্রাহক যোগ' },
  'nav.item.list-customers': { en: 'List Customers', bn: 'গ্রাহক তালিকা' },
  'nav.item.search-customer': { en: 'Search Customer', bn: 'গ্রাহক খুঁজুন' },
  'nav.item.customer-payments': { en: 'Customer Payments', bn: 'গ্রাহক পেমেন্ট' },
  'nav.item.packages': { en: 'Packages', bn: 'প্যাকেজসমূহ' },
  'nav.item.pop': { en: 'POP', bn: 'পপ (POP)' },
  'nav.item.box': { en: 'Box', bn: 'বক্স (TJ/Splitter)' },
  'nav.item.sq-location': { en: 'SQ Location', bn: 'SQ লোকেশন' },
  'nav.item.session-log': { en: 'Session Log', bn: 'সেশন লগ' },
  'nav.item.billing-cycle': { en: 'Billing Cycle', bn: 'বিলিং সাইকেল' },
  'nav.item.due-report': { en: 'Due Report', bn: 'বকেয়া রিপোর্ট' },
  'nav.item.reconnect-report': { en: 'Reconnect Report', bn: 'রিকানেক্ট রিপোর্ট' },
  'nav.item.cust-summ': { en: 'Cust Summ', bn: 'গ্রাহক সামারি' },
  'nav.item.disconnect-analysis': { en: 'Disconnect Analysis', bn: 'ডিসকানেক্ট বিশ্লেষণ' },
  'nav.item.new-customer-list': { en: 'New Customer List', bn: 'নতুন গ্রাহক তালিকা' },
  'nav.item.new-customer-count': { en: 'New Customer Count', bn: 'নতুন গ্রাহক সংখ্যা' },
  'nav.item.inactive-customer-count': { en: 'Inactive Customer Count', bn: 'নিষ্ক্রিয় গ্রাহক সংখ্যা' },
  'nav.item.pop-inactive': { en: 'POP Inactive', bn: 'পপ নিষ্ক্রিয়' },
  'nav.item.inventory': { en: 'Fiber & Hardware Stock', bn: 'ফাইবার ও হার্ডওয়্যার স্টক' },
  'nav.item.cpe-warranty': { en: 'CPE QR & Hardware Warranty', bn: 'CPE QR ও হার্ডওয়্যার ওয়ারেন্টি' },

  // Sidebar module items — Tickets & SMS
  'nav.item.sla-escalation': { en: 'SLA Auto-Escalation Matrix', bn: 'SLA অটো-এসকেलेशन ম্যাট্রিক্স' },
  'nav.item.tickets-all': { en: 'List All Tickets', bn: 'সকল টিকেট তালিকা' },
  'nav.item.tickets-my': { en: 'List MY Ticket', bn: 'আমার টিকেটসমূহ' },
  'nav.item.ticket-create': { en: 'Create Ticket', bn: 'নতুন টিকেট তৈরি' },
  'nav.item.ticket-summary': { en: 'Ticket Summary', bn: 'টিকেট সামারি' },
  'nav.item.ticket-topics': { en: 'Ticket Topics', bn: 'টিকেট টপিক' },
  'nav.item.sales-query': { en: 'Sales Query', bn: 'সেলস কুয়েরি' },
  'nav.item.sms-send': { en: 'Send SMS', bn: 'এসএমএস পাঠান' },
  'nav.item.sms-report': { en: 'SMS Report', bn: 'এসএমএস রিপোর্ট' },

  // Sidebar module items — Users & RBAC
  'nav.item.staff-roles': { en: 'Staff & RBAC Manager', bn: 'স্টাফ ও RBAC ম্যানেজার' },
  'nav.item.staff-roles.system': { en: 'User Management (18 Roles)', bn: 'ইউজার ম্যানেজমেন্ট (১৮ রোল)' },
  'nav.item.staff-roles.marketing': { en: 'Marketing Team Manager', bn: 'মার্কেটিং টিম ম্যানেজার' },
  'nav.item.recruitment-hub': { en: 'Recruitment & Interview Results', bn: 'নিয়োগ ও ইন্টারভিউ ফলাফল' },
  'nav.item.audit-logs': { en: 'User Activity & Audit Log', bn: 'অ্যাক্টিভিটি ও অডিট লগ' },
  'nav.item.todo-list': { en: 'To DO List', bn: 'কাজের তালিকা' },
  'nav.item.schedule-actions': { en: 'Schedule Actions', bn: 'শিডিউল অ্যাকশন' },

  // Sidebar module items — Reports & Finance ERP
  'nav.item.my-requisitions': { en: 'My Requisitions & Approvals', bn: 'আমার রিকুইজিশন ও অনুমোদন' },
  'nav.item.staff-erp': { en: 'Staff ERP & CBAS Approvals', bn: 'স্টাফ ERP ও CBAS অনুমোদন' },
  'nav.item.revenue-omnichannel': { en: 'SSLCommerz, OTT, Hotspot & WA', bn: 'SSLCommerz, OTT, হটস্পট ও WA' },
  'nav.item.accounts-portal': { en: 'Account Team Portal', bn: 'অ্যাকাউন্টস টিম পোর্টাল' },
  'nav.item.finance-erp': { en: 'ISP Finance ERP & Mushak 6.3', bn: 'ISP ফাইন্যান্স ERP ও মূসক ৬.৩' },
  'nav.item.executive-analytics': { en: 'Executive P&L & Margin CFO', bn: 'এক্সিকিউটিভ P&L ও মার্জিন' },
  'nav.item.collector-desk': { en: 'Zone Cash Collector & Handover', bn: 'জোন ক্যাশ কালেক্টর ও হ্যান্ডওভার' },
  'nav.item.payment-search': { en: 'Payment Search', bn: 'পেমেন্ট খুঁজুন' },

  // Sidebar module items — Client Selfcare
  'nav.item.client-overview': { en: 'My Connection & Pay', bn: 'আমার সংযোগ ও বিল পে' },
  'nav.item.client-growth': { en: 'Fix Line, Referral & Turbo', bn: 'লাইন ফিক্স, রেফারেল ও টার্বো' },
  'nav.item.client-media': { en: 'Movie & FTP Server', bn: 'মুভি ও FTP সার্ভার' },
  'nav.item.client-livetv': { en: 'Live TV (BDIX IPTV)', bn: 'লাইভ টিভি (BDIX IPTV)' },
  'nav.item.client-speedtest': { en: 'Speed Check & Optical dBm', bn: 'স্পিড টেস্ট ও অপটিক্যাল dBm' },
  'nav.item.client-invoices': { en: 'Invoices & Ledger', bn: 'ইনভয়েস ও লেজার' },

  // Sidebar module items — Settings
  'nav.item.portal-secrets': { en: 'Portal Secrets & Gateway Keys', bn: 'পোর্টাল সিক্রেট ও গেটওয়ে কি' },
  'nav.item.hardware-settings': { en: 'Server & Hardware Integration', bn: 'সার্ভার ও হার্ডওয়্যার ইন্টিগ্রেশন' },
  'nav.item.alert-bot': { en: 'Telegram / WhatsApp Alerts', bn: 'টেলিগ্রাম / হোয়াটসঅ্যাপ অ্যালার্ট' },
  'nav.item.backup-restore': { en: 'Full System DB Backup & Restore', bn: 'সম্পূর্ণ DB ব্যাকআপ ও রিস্টোর' },
  'nav.item.change-pass': { en: 'Change Pass', bn: 'পাসওয়ার্ড পরিবর্তন' },
  'nav.item.authenticator-app': { en: 'Authenticator App', bn: 'অথেনটিকেটর অ্যাপ' },
  'nav.item.rustdesk-bdix': { en: 'Download RustDesk (BDIX)', bn: 'RustDesk ডাউনলোড (BDIX)' },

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

function readInitialLanguage(): PortalLanguage {
  if (typeof window === 'undefined') return 'en';
  try {
    const portalVal = window.localStorage.getItem(STORAGE_KEY);
    if (portalVal === 'bn' || portalVal === 'en') return portalVal;
    const publicVal = window.localStorage.getItem(PUBLIC_LOCALE_STORAGE_KEY);
    if (publicVal === 'bn' || publicVal === 'en') return publicVal;
  } catch {
    // Ignore storage errors in restricted iframes
  }
  return 'en';
}

function persistLanguage(next: PortalLanguage): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, next);
    window.localStorage.setItem(PUBLIC_LOCALE_STORAGE_KEY, next);
    document.documentElement.lang = next === 'bn' ? 'bn' : 'en';
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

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
  const [lang, setLangState] = useState<PortalLanguage>(readInitialLanguage);

  const applyLang = useCallback((next: PortalLanguage) => {
    persistLanguage(next);
    setLangState(next);
    try {
      window.dispatchEvent(new CustomEvent<PortalLanguage>(LOCALE_CHANGE_EVENT, { detail: next }));
    } catch {
      // Ignore event dispatch failures
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: PortalLanguage = prev === 'en' ? 'bn' : 'en';
      persistLanguage(next);
      try {
        window.dispatchEvent(new CustomEvent<PortalLanguage>(LOCALE_CHANGE_EVENT, { detail: next }));
      } catch {
        // Ignore event dispatch failures
      }
      return next;
    });
  }, []);

  useEffect(() => {
    persistLanguage(lang);
  }, [lang]);

  // Keep synced with public showcase events & other browser tabs.
  useEffect(() => {
    const onCustomLocale = (event: Event) => {
      const detail = (event as CustomEvent<unknown>).detail;
      if (detail === 'en' || detail === 'bn') {
        setLangState((prev) => (prev === detail ? prev : detail));
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === PUBLIC_LOCALE_STORAGE_KEY) {
        const next = event.newValue;
        if (next === 'en' || next === 'bn') {
          setLangState((prev) => (prev === next ? prev : next));
        }
      }
    };
    window.addEventListener(LOCALE_CHANGE_EVENT, onCustomLocale);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(LOCALE_CHANGE_EVENT, onCustomLocale);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang: applyLang,
      toggleLang,
      t: (key, fallback) => {
        const entry = TRANSLATIONS[key];
        if (entry) return entry[lang];
        return fallback ?? key;
      },
    }),
    [lang, applyLang, toggleLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
