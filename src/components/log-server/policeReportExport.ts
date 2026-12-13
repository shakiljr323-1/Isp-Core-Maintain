import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { NatTraceCorrelationResult } from './types';

export function formatTimestampForZone(isoUtc: string, zone: 'Asia/Dhaka' | 'UTC'): string {
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return isoUtc;
  try {
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone === 'Asia/Dhaka' ? 'Asia/Dhaka' : 'UTC',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
    return `${formatted} ${zone === 'Asia/Dhaka' ? 'BST (UTC+6)' : 'UTC'}`;
  } catch {
    return date.toISOString();
  }
}

export function exportOfficialPoliceResponsePdf(params: {
  trace: NatTraceCorrelationResult;
  companyName: string;
  licenseNumber?: string;
  ispAddress?: string;
  ispHotline?: string;
  preparedBy?: string;
}): void {
  const { trace, companyName, licenseNumber, ispAddress, ispHotline, preparedBy } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Header Banner
  doc.setFillColor(12, 18, 34);
  doc.rect(0, 0, 210, 34, 'F');
  doc.setTextColor(251, 191, 36);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(companyName.toUpperCase(), 14, 14);

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('OFFICIAL LAW ENFORCEMENT / BTRC IPDR & NAT CORRELATION RESPONSE', 14, 21);
  doc.text(
    `BTRC License: ${licenseNumber || 'ISP-NAT-2026-BD'}  |  Hotline: ${ispHotline || '+880 1700-009900'}`,
    14,
    27
  );

  // Reference Metadata Block
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(`Report Ref: ${trace.reportRefNo}`, 14, 43);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(`Generated: ${formatTimestampForZone(trace.generatedAtUtc, 'Asia/Dhaka')}`, 14, 49);
  doc.text(
    `Requesting Agency / Thana: ${trace.query.requestingAgency || 'Cyber Crime Investigation Unit / Law Enforcement'}`,
    14,
    55
  );
  doc.text(`Notice / Case Ref: ${trace.query.caseReference || 'Official Written Requisition'}`, 14, 61);
  doc.text(`ISP Registered Office: ${ispAddress || 'Dhaka, Bangladesh'}`, 14, 67);

  // Section 1: Subscriber Identification (KYC / NID)
  const sub = trace.step3CustomerProfile;
  autoTable(doc, {
    startY: 73,
    head: [['1. Verified Subscriber KYC & Identity Profile', 'Matched Record']],
    body: [
      ['Subscriber Full Name', sub?.fullName || 'Unlinked Subscriber'],
      ['National ID (NID)', sub?.nidNumber || 'Pending KYC'],
      ['Registered Mobile', sub?.phone || 'N/A'],
      ['Installation Full Address', sub?.address || 'N/A'],
      ['Subscriber Account ID', sub?.userId || 'N/A'],
      ['PPPoE Username', sub?.pppoeUsername || trace.step2RadacctSession?.pppoeUsername || 'N/A'],
      ['Subscribed Package & Status', sub ? `${sub.packageName} (${sub.speedMbps} Mbps) — ${sub.status}` : 'N/A'],
      ['POP / OLT / ONU Hardware', sub ? `${sub.popName} | ${sub.oltName} (${sub.ponPort}) | ONU ${sub.onuMac}` : 'N/A'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 64 } },
  });

  // Section 2: Technical NAT Translation Log (Step 1)
  const nat = trace.step1NatHit;
  const afterY1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 140;
  autoTable(doc, {
    startY: afterY1 + 6,
    head: [['2. CGNAT / Syslog Translation Evidence (Step 1)', 'Technical Value']],
    body: [
      ['Incident Search Timestamp', formatTimestampForZone(trace.searchedWindow.incidentTimestampUtc, 'Asia/Dhaka')],
      ['Matched NAT Log Timestamp (BST)', nat ? formatTimestampForZone(nat.timestampUtc, 'Asia/Dhaka') : 'N/A'],
      ['Matched NAT Log Timestamp (UTC)', nat ? formatTimestampForZone(nat.timestampUtc, 'UTC') : 'N/A'],
      ['Time Delta from Notice', nat ? `${nat.timeDeltaSeconds}s (within ±${trace.searchedWindow.toleranceMinutes}m window)` : 'N/A'],
      ['Public IP : Source Port', nat ? `${nat.publicIp}:${nat.publicPort}` : `${trace.query.publicIp}:${trace.query.sourcePort}`],
      ['Translated Private IP : Port', nat ? `${nat.privateIp}:${nat.privatePort}` : 'N/A'],
      ['Destination IP : Port (Protocol)', nat ? `${nat.destinationIp}:${nat.destinationPort} (${nat.protocol} / ${nat.natAction})` : 'N/A'],
      ['Edge NAT Router', nat ? `${nat.routerName} (${nat.routerIp})` : 'N/A'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 64 } },
  });

  // Section 3: RADIUS Accounting Session History (Step 2)
  const rad = trace.step2RadacctSession;
  const afterY2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 205;
  autoTable(doc, {
    startY: afterY2 + 6,
    head: [['3. RADIUS Accounting (radacct) Session Verification (Step 2)', 'Session Value']],
    body: [
      ['RADIUS Acct-Session-ID', rad?.acctSessionId || 'N/A'],
      ['Framed Private IP Address', rad?.framedIpAddress || 'N/A'],
      ['CPE / Router MAC (Calling-Station-Id)', rad?.callingStationId || 'N/A'],
      ['NAS / BNG Router IP & VLAN', rad ? `${rad.nasIpAddress} | VLAN ${rad.vlanId} (${rad.interfaceName})` : 'N/A'],
      ['Session Start Time (BST)', rad ? formatTimestampForZone(rad.startTime, 'Asia/Dhaka') : 'N/A'],
      ['Session Stop Time / State', rad?.stopTime ? formatTimestampForZone(rad.stopTime, 'Asia/Dhaka') : rad?.sessionStatus || 'Active Session'],
      ['Session Traffic Volume', rad ? `Down: ${rad.inputOctetsMb.toFixed(1)} MB | Up: ${rad.outputOctetsMb.toFixed(1)} MB` : 'N/A'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 64 } },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 262;
  const footerY = Math.min(276, finalY + 12);
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    'Certification: This technical correlation report is generated directly from immutable ISP NAT Syslog & RADIUS Accounting records per BTRC IPDR directives.',
    14,
    footerY,
    { maxWidth: 182 }
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Authorized Compliance Officer: ${preparedBy || 'NOC Compliance Desk'}`, 14, footerY + 11);
  doc.text('Signature & Official Seal: __________________________', 120, footerY + 11);

  doc.save(`${trace.reportRefNo}_${trace.query.publicIp}_${trace.query.sourcePort}.pdf`);
}
