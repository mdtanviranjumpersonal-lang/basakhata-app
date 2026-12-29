import {
  BILL_LABELS,
  formatAmount,
  formatDateReadable,
  formatMonthDual,
  resolveHouseField,
} from './i18n';
import { computeBillSummary } from './storage';
import { BILL_KEYS } from '../types/rent';
import type {
  HouseInfo,
  MonthRecord,
  ReceiptLanguage,
  Tenant,
} from '../types/rent';

interface RenderReceiptOptions {
  house: HouseInfo;
  tenant: Tenant;
  record: MonthRecord;
  receiptLang: ReceiptLanguage;
  useBengaliDigits: boolean;
  currencySymbol?: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  if (!text) return ['—'];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines.length > 0 ? lines : ['—'];
}

function dualLabel(bn: string, en: string, lang: ReceiptLanguage): string {
  if (lang === 'bn') return bn;
  if (lang === 'en') return en;
  return `${bn} / ${en}`;
}

export async function renderReceiptToDataUrl(options: RenderReceiptOptions): Promise<string> {
  const {
    house,
    tenant,
    record,
    receiptLang,
    useBengaliDigits,
    currencySymbol = '৳',
  } = options;

  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }

  const displayLang = receiptLang === 'en' ? 'en' : 'bn';
  const summary = computeBillSummary(record.bills, record.paidAmount);
  const amountLang = receiptLang === 'en' ? 'en' : 'bn';
  const useBnDigits = receiptLang === 'en' ? false : useBengaliDigits;

  const fmtAmt = (val: number) => formatAmount(val, amountLang, useBnDigits, currencySymbol);

  const resolvedHouseName = resolveHouseField(house.houseName, 'houseName', displayLang);
  const resolvedLandlord = resolveHouseField(house.landlordName, 'landlordName', displayLang);
  const resolvedAddress = resolveHouseField(house.address, 'address', displayLang);
  const resolvedPhone = resolveHouseField(house.phone, 'phone', displayLang);
  const resolvedEmail = resolveHouseField(house.email, 'email', displayLang);

  const issueDate = formatDateReadable(record.updatedAt, displayLang, useBnDigits);
  const monthLabel = formatMonthDual(record.month, receiptLang, useBnDigits);

  const photoImg = tenant.photoDataUrl ? await loadImageElement(tenant.photoDataUrl) : null;

  const width = 820;
  const height = 1040;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable');
  }
  ctx.scale(scale, scale);

  const fontSans = `"Hind Siliguri", "Plus Jakarta Sans", system-ui, sans-serif`;
  const fontMono = `"IBM Plex Mono", ui-monospace, monospace`;

  // Background white paper sheet
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Subtle outer security border
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(20, 20, width - 40, height - 40);

  // Top Header Band
  const bandX = 20;
  const bandY = 20;
  const bandW = width - 40;
  const bandH = 186;
  ctx.fillStyle = '#0F5C4D';
  ctx.fillRect(bandX, bandY, bandW, bandH);

  // Subtle decorative horizontal rule at bottom of band
  ctx.fillStyle = '#0A4338';
  ctx.fillRect(bandX, bandY + bandH - 6, bandW, 6);

  // Receipt Label (left top)
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.font = `600 13px ${fontSans}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    dualLabel('বাসাভাড়া ও ইউটিলিটি বিল রিসিট', 'RENT & UTILITY BILL RECEIPT', receiptLang),
    52,
    58,
  );

  // House Name (big display title)
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 28px ${fontSans}`;
  const houseLines = wrapTextLines(ctx, resolvedHouseName, 440);
  let hy = 96;
  for (const ln of houseLines.slice(0, 2)) {
    ctx.fillText(ln, 52, hy);
    hy += 34;
  }

  // House Address & Contact lines
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = `400 13.5px ${fontSans}`;
  ctx.fillText(resolvedAddress.slice(0, 68), 52, Math.max(hy + 4, 134));
  ctx.fillText(
    `${dualLabel('ফোন', 'Phone', receiptLang)}: ${resolvedPhone}   ·   ${resolvedEmail}`,
    52,
    Math.max(hy + 26, 156),
  );
  ctx.fillText(
    `${dualLabel('বাড়িওয়ালা', 'Landlord', receiptLang)}: ${resolvedLandlord}`,
    52,
    Math.max(hy + 48, 178),
  );

  // Right side Receipt Meta Box inside header
  const metaX = 528;
  const metaY = 48;
  const metaW = 240;
  const metaH = 112;
  drawRoundedRect(ctx, metaX, metaY, metaW, metaH, 8);
  ctx.fillStyle = 'rgba(255,255,255,0.11)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `500 11px ${fontSans}`;
  ctx.fillText(dualLabel('রিসিট আইডি', 'RECEIPT ID', receiptLang), metaX + 16, metaY + 28);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `600 14.5px ${fontMono}`;
  ctx.fillText(record.receiptId, metaX + 16, metaY + 49);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `500 11px ${fontSans}`;
  ctx.fillText(dualLabel('প্রদানের তারিখ', 'ISSUE DATE', receiptLang), metaX + 16, metaY + 76);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `500 13px ${fontSans}`;
  ctx.fillText(issueDate, metaX + 16, metaY + 96);

  // Status Stamp Bar below header
  let curY = bandY + bandH + 26;
  const innerX = 52;
  const innerW = width - 104;

  // Month & Overall Status Strip
  drawRoundedRect(ctx, innerX, curY, innerW, 56, 8);
  ctx.fillStyle = summary.hasDue ? '#FEF2F2' : '#F0FDF4';
  ctx.fill();
  ctx.strokeStyle = summary.hasDue ? '#FECACA' : '#BBF7D0';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#374151';
  ctx.font = `600 14px ${fontSans}`;
  ctx.fillText(`${dualLabel('বিলের মাস', 'Billing Month', receiptLang)}:`, innerX + 18, curY + 34);
  ctx.fillStyle = '#111827';
  ctx.font = `700 15.5px ${fontSans}`;
  ctx.fillText(monthLabel, innerX + (receiptLang === 'both' ? 186 : 126), curY + 34);

  // Status badge pill on right of strip
  const statusLabel = summary.hasDue
    ? dualLabel('বকেয়া', 'DUE', receiptLang)
    : dualLabel('পরিশোধিত', 'PAID', receiptLang);
  ctx.font = `700 14px ${fontSans}`;
  const statusTextW = ctx.measureText(statusLabel).width;
  const badgeW = Math.max(110, statusTextW + 34);
  const badgeX = innerX + innerW - badgeW - 14;
  drawRoundedRect(ctx, badgeX, curY + 12, badgeW, 32, 6);
  ctx.fillStyle = summary.hasDue ? '#B91C1C' : '#15803D';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText(statusLabel, badgeX + badgeW / 2, curY + 33);

  // Tenant Details Section
  curY += 80;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F5C4D';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText(
    dualLabel('ভাড়াটিয়ার বিবরণ', 'TENANT INFORMATION', receiptLang),
    innerX,
    curY,
  );
  curY += 10;
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, curY);
  ctx.lineTo(innerX + innerW, curY);
  ctx.stroke();

  curY += 20;
  const tenantBoxTop = curY;

  // Optional tenant portrait thumbnail on the right
  const infoTextMaxW = photoImg ? innerW - 118 : innerW;
  if (photoImg) {
    const px = innerX + innerW - 88;
    const py = tenantBoxTop - 2;
    const ps = 88;
    ctx.save();
    drawRoundedRect(ctx, px, py, ps, ps, 8);
    ctx.clip();
    // cover fit
    const ir = photoImg.width / photoImg.height;
    let dw = ps;
    let dh = ps;
    let dx = px;
    let dy = py;
    if (ir > 1) {
      dw = ps * ir;
      dx = px - (dw - ps) / 2;
    } else {
      dh = ps / ir;
      dy = py - (dh - ps) / 2;
    }
    ctx.drawImage(photoImg, dx, dy, dw, dh);
    ctx.restore();
    drawRoundedRect(ctx, px, py, ps, ps, 8);
    ctx.strokeStyle = '#D1D5DB';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const drawInfoRow = (label: string, value: string, y: number) => {
    ctx.fillStyle = '#6B7280';
    ctx.font = `500 13px ${fontSans}`;
    ctx.fillText(label, innerX, y);
    ctx.fillStyle = '#111827';
    ctx.font = `600 14px ${fontSans}`;
    const vLines = wrapTextLines(ctx, value || '—', infoTextMaxW - 190);
    ctx.fillText(vLines[0], innerX + 185, y);
  };

  drawInfoRow(dualLabel('ভাড়াটিয়ার নাম', 'Tenant Name', receiptLang), tenant.name, curY + 8);
  drawInfoRow(dualLabel('ফ্ল্যাট / ইউনিট', 'Flat / Unit', receiptLang), tenant.unit, curY + 34);
  drawInfoRow(dualLabel('ফোন নম্বর', 'Phone Number', receiptLang), tenant.phone || '—', curY + 60);
  drawInfoRow(dualLabel('ইমেইল', 'Email', receiptLang), tenant.email || '—', curY + 86);
  drawInfoRow(
    dualLabel('স্থায়ী / পূর্বের ঠিকানা', 'Permanent Address', receiptLang),
    tenant.permanentAddress || '—',
    curY + 112,
  );

  // Bill Breakdown Table
  curY = tenantBoxTop + 148;
  ctx.fillStyle = '#0F5C4D';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText(
    dualLabel('মাসিক বিলের হিসাব', 'MONTHLY BILL BREAKDOWN', receiptLang),
    innerX,
    curY,
  );
  curY += 14;

  // Table header
  ctx.fillStyle = '#F3F4F6';
  ctx.fillRect(innerX, curY, innerW, 40);
  ctx.strokeStyle = '#D1D5DB';
  ctx.lineWidth = 1;
  ctx.strokeRect(innerX, curY, innerW, 40);

  ctx.fillStyle = '#374151';
  ctx.font = `700 12.5px ${fontSans}`;
  ctx.textAlign = 'left';
  ctx.fillText(dualLabel('বিলের খাত', 'Bill Item', receiptLang), innerX + 16, curY + 25);
  ctx.fillText(dualLabel('নোট / বিবরণ', 'Note', receiptLang), innerX + 275, curY + 25);
  ctx.textAlign = 'center';
  ctx.fillText(dualLabel('অবস্থা', 'Status', receiptLang), innerX + 495, curY + 25);
  ctx.textAlign = 'right';
  ctx.fillText(dualLabel('টাকার পরিমাণ', 'Amount', receiptLang), innerX + innerW - 16, curY + 25);

  curY += 40;
  const rowH = 48;

  BILL_KEYS.forEach((key, idx) => {
    const item = record.bills[key];
    const rowTop = curY + idx * rowH;

    if (idx % 2 === 1) {
      ctx.fillStyle = '#FAFAFA';
      ctx.fillRect(innerX, rowTop, innerW, rowH);
    }

    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(innerX, rowTop + rowH);
    ctx.lineTo(innerX + innerW, rowTop + rowH);
    ctx.stroke();

    // Vertical outer borders
    ctx.beginPath();
    ctx.moveTo(innerX, rowTop);
    ctx.lineTo(innerX, rowTop + rowH);
    ctx.moveTo(innerX + innerW, rowTop);
    ctx.lineTo(innerX + innerW, rowTop + rowH);
    ctx.stroke();

    const lbl = BILL_LABELS[key];
    ctx.textAlign = 'left';
    ctx.fillStyle = '#111827';
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(dualLabel(lbl.bn, lbl.en, receiptLang), innerX + 16, rowTop + 29);

    ctx.fillStyle = '#6B7280';
    ctx.font = `400 12.5px ${fontSans}`;
    const noteText = item.note?.trim() ? item.note.trim().slice(0, 26) : '—';
    ctx.fillText(noteText, innerX + 275, rowTop + 29);

    // Status pill per row (avoid contradictory PAID/DUE per row when a manual lump-sum paidAmount is active)
    const rowPaid = Boolean(item.paid);
    const pillLabel = summary.isCustomPaid
      ? dualLabel('হিসাবভুক্ত', 'BILLED', receiptLang)
      : rowPaid
        ? dualLabel('পরিশোধিত', 'PAID', receiptLang)
        : dualLabel('বকেয়া', 'DUE', receiptLang);
    ctx.font = `600 11.5px ${fontSans}`;
    const pw = Math.max(76, ctx.measureText(pillLabel).width + 22);
    const px = innerX + 495 - pw / 2;
    drawRoundedRect(ctx, px, rowTop + 12, pw, 24, 5);
    ctx.fillStyle = summary.isCustomPaid
      ? '#F3F4F6'
      : rowPaid
        ? '#DCFCE7'
        : '#FEE2E2';
    ctx.fill();
    ctx.fillStyle = summary.isCustomPaid
      ? '#4B5563'
      : rowPaid
        ? '#15803D'
        : '#B91C1C';
    ctx.textAlign = 'center';
    ctx.fillText(pillLabel, innerX + 495, rowTop + 28);

    // Amount
    ctx.textAlign = 'right';
    ctx.fillStyle = '#111827';
    ctx.font = `600 14.5px ${fontSans}`;
    ctx.fillText(fmtAmt(item.amount), innerX + innerW - 16, rowTop + 29);
  });

  // Totals Summary Card
  curY += BILL_KEYS.length * rowH + 22;
  const totX = innerX + innerW - 330;
  const totW = 330;

  drawRoundedRect(ctx, totX, curY, totW, 134, 8);
  ctx.fillStyle = '#F9FAFB';
  ctx.fill();
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 1;
  ctx.stroke();

  const drawTotalLine = (
    label: string,
    val: string,
    y: number,
    color: string,
    bold = false,
  ) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = bold ? '#111827' : '#4B5563';
    ctx.font = `${bold ? 700 : 500} ${bold ? 15 : 13.5}px ${fontSans}`;
    ctx.fillText(label, totX + 18, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = color;
    ctx.font = `${bold ? 700 : 600} ${bold ? 16.5 : 14}px ${fontSans}`;
    ctx.fillText(val, totX + totW - 18, y);
  };

  drawTotalLine(
    dualLabel('সর্বমোট বিল', 'Total Bill', receiptLang),
    fmtAmt(summary.total),
    curY + 34,
    '#111827',
  );
  drawTotalLine(
    dualLabel('জমা', 'Paid', receiptLang),
    fmtAmt(summary.paid),
    curY + 64,
    '#15803D',
  );

  ctx.strokeStyle = '#D1D5DB';
  ctx.beginPath();
  ctx.moveTo(totX + 18, curY + 82);
  ctx.lineTo(totX + totW - 18, curY + 82);
  ctx.stroke();

  drawTotalLine(
    dualLabel('বকেয়া', 'Due', receiptLang),
    fmtAmt(summary.due),
    curY + 112,
    summary.hasDue ? '#B91C1C' : '#15803D',
    true,
  );

  // Left side Status note / verification block
  ctx.textAlign = 'left';
  ctx.fillStyle = '#374151';
  ctx.font = `600 13px ${fontSans}`;
  ctx.fillText(
    dualLabel('রিসিটের স্থিতি', 'Payment Status', receiptLang),
    innerX,
    curY + 28,
  );
  ctx.fillStyle = summary.hasDue ? '#B91C1C' : '#15803D';
  ctx.font = `700 20px ${fontSans}`;
  ctx.fillText(
    summary.hasDue
      ? dualLabel('বকেয়া রয়েছে', 'BALANCE DUE', receiptLang)
      : dualLabel('সম্পূর্ণ পরিশোধিত', 'PAID IN FULL', receiptLang),
    innerX,
    curY + 56,
  );
  ctx.fillStyle = '#6B7280';
  ctx.font = `400 12px ${fontSans}`;
  const noticeText = summary.isCustomPaid
    ? dualLabel(
        'মোট জমা (আংশিক/ম্যানুয়াল) থেকে বকেয়া স্বয়ংক্রিয়ভাবে সমন্বিত। এটি একটি লকড ডিজিটাল রিসিট।',
        'Balance adjusted from recorded paid amount. Locked non-editable digital receipt.',
        receiptLang,
      )
    : dualLabel(
        'এটি একটি লকড ডিজিটাল রিসিট। ডাউনলোড বা প্রিন্টের পর সরাসরি লেখা পরিবর্তনযোগ্য নয়।',
        'This is a locked digital receipt image. Text and figures cannot be edited directly.',
        receiptLang,
      );
  const noticeLines = wrapTextLines(ctx, noticeText, 340);
  noticeLines.forEach((ln, i) => {
    ctx.fillText(ln, innerX, curY + 84 + i * 18);
  });

  // Signature Row
  const sigY = height - 118;
  ctx.strokeStyle = '#9CA3AF';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(innerX, sigY);
  ctx.lineTo(innerX + 210, sigY);
  ctx.moveTo(innerX + innerW - 210, sigY);
  ctx.lineTo(innerX + innerW, sigY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#4B5563';
  ctx.font = `600 12.5px ${fontSans}`;
  ctx.fillText(
    dualLabel('ভাড়াটিয়ার স্বাক্ষর', 'Tenant Signature', receiptLang),
    innerX,
    sigY + 20,
  );

  ctx.textAlign = 'right';
  ctx.fillText(
    dualLabel('বাড়িওয়ালার স্বাক্ষর', 'Landlord Signature', receiptLang),
    innerX + innerW,
    sigY + 20,
  );

  // Footer strip
  ctx.strokeStyle = '#E5E7EB';
  ctx.beginPath();
  ctx.moveTo(innerX, height - 66);
  ctx.lineTo(innerX + innerW, height - 66);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#9CA3AF';
  ctx.font = `400 11.5px ${fontSans}`;
  ctx.fillText(
    `${resolvedHouseName}  ·  ${dualLabel('রিসিট আইডি', 'Receipt ID', receiptLang)}: ${record.receiptId}`,
    innerX,
    height - 44,
  );
  ctx.textAlign = 'right';
  ctx.fillText(
    `${dualLabel('প্রদানের তারিখ', 'Generated', receiptLang)}: ${issueDate}`,
    innerX + innerW,
    height - 44,
  );

  return canvas.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function copyReceiptPngToClipboard(dataUrl: string): Promise<boolean> {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      return false;
    }
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

export function buildShareMessage(options: RenderReceiptOptions): {
  subject: string;
  body: string;
} {
  const {
    house,
    tenant,
    record,
    receiptLang,
    useBengaliDigits,
    currencySymbol = '৳',
  } = options;

  const displayLang = receiptLang === 'en' ? 'en' : 'bn';
  const useBn = receiptLang === 'en' ? false : useBengaliDigits;
  const summary = computeBillSummary(record.bills, record.paidAmount);
  const houseName = resolveHouseField(house.houseName, 'houseName', displayLang);
  const landlord = resolveHouseField(house.landlordName, 'landlordName', displayLang);
  const monthLabel = formatMonthDual(record.month, receiptLang, useBn);
  const fmt = (n: number) => formatAmount(n, displayLang, useBn, currencySymbol);

  const lines: string[] = [];
  if (receiptLang === 'en') {
    lines.push(`${houseName} — Rent Receipt (${monthLabel})`);
    lines.push(`Receipt ID: ${record.receiptId}`);
    lines.push(`Tenant: ${tenant.name} (Flat ${tenant.unit})`);
    lines.push('---');
    for (const k of BILL_KEYS) {
      const item = record.bills[k];
      if (summary.isCustomPaid) {
        lines.push(`${BILL_LABELS[k].en}: ${fmt(item.amount)}`);
      } else {
        lines.push(`${BILL_LABELS[k].en}: ${fmt(item.amount)} [${item.paid ? 'PAID' : 'DUE'}]`);
      }
    }
    lines.push('---');
    lines.push(`Total Bill: ${fmt(summary.total)}`);
    lines.push(`Paid: ${fmt(summary.paid)}`);
    lines.push(`Due: ${fmt(summary.due)}`);
    lines.push(`Status: ${summary.hasDue ? 'DUE' : 'PAID IN FULL'}`);
    lines.push('');
    lines.push(`Please find the locked receipt image/PDF attached.`);
    lines.push(`— ${landlord} (${resolveHouseField(house.phone, 'phone', 'en')})`);
  } else {
    lines.push(`${houseName} — ভাড়া ও বিলের রিসিট (${monthLabel})`);
    lines.push(`রিসিট আইডি: ${record.receiptId}`);
    lines.push(`ভাড়াটিয়া: ${tenant.name} (ফ্ল্যাট ${tenant.unit})`);
    lines.push('---');
    for (const k of BILL_KEYS) {
      const item = record.bills[k];
      const label =
        receiptLang === 'both'
          ? `${BILL_LABELS[k].bn} / ${BILL_LABELS[k].en}`
          : BILL_LABELS[k].bn;
      if (summary.isCustomPaid) {
        lines.push(`${label}: ${fmt(item.amount)}`);
      } else {
        const st = item.paid
          ? receiptLang === 'both'
            ? 'পরিশোধিত / PAID'
            : 'পরিশোধিত'
          : receiptLang === 'both'
            ? 'বকেয়া / DUE'
            : 'বকেয়া';
        lines.push(`${label}: ${fmt(item.amount)} [${st}]`);
      }
    }
    lines.push('---');
    lines.push(`সর্বমোট বিল: ${fmt(summary.total)}`);
    lines.push(`জমা: ${fmt(summary.paid)}`);
    lines.push(`বকেয়া: ${fmt(summary.due)}`);
    lines.push(
      `অবস্থা: ${
        summary.hasDue
          ? receiptLang === 'both'
            ? 'বকেয়া / DUE'
            : 'বকেয়া'
          : receiptLang === 'both'
            ? 'পরিশোধিত / PAID'
            : 'পরিশোধিত'
      }`,
    );
    lines.push('');
    lines.push(
      receiptLang === 'both'
        ? 'লকড রিসিট ইমেজ/PDF সাথে সংযুক্ত করা হলো।'
        : 'লকড রিসিট ইমেজ/PDF সাথে যুক্ত করে দেওয়া হলো।',
    );
    lines.push(`— ${landlord} (${resolveHouseField(house.phone, 'phone', 'bn')})`);
  }

  const subject =
    receiptLang === 'en'
      ? `Rent Receipt (${monthLabel}) - Flat ${tenant.unit} - ${record.receiptId}`
      : `বাসাভাড়ার রিসিট (${monthLabel}) - ফ্ল্যাট ${tenant.unit} - ${record.receiptId}`;

  return { subject, body: lines.join('\n') };
}

export function normalizeBangladeshPhoneForWhatsApp(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string, text: string): string {
  const normalized = normalizeBangladeshPhoneForWhatsApp(phone);
  const encoded = encodeURIComponent(text);
  return normalized
    ? `https://wa.me/${normalized}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

export function buildMailtoUrl(email: string, subject: string, body: string): string {
  const params = `subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  return `mailto:${encodeURIComponent(email.trim())}?${params}`;
}
