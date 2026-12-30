const FORMATS = {
  markdown: {
    extension: 'md',
    mime: 'text/markdown; charset=utf-8',
  },
  json: {
    extension: 'json',
    mime: 'application/json; charset=utf-8',
  },
  docx: {
    extension: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  },
  pptx: {
    extension: 'pptx',
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  },
  xlsx: {
    extension: 'xlsx',
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  },
};

export const REPORT_FORMATS = Object.keys(FORMATS);

function optionalString(value, key, maxLength) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') throw new Error(`"${key}" must be a string.`);
  const trimmed = value.trim();
  if (trimmed === '') return undefined;
  if (trimmed.length > maxLength) throw new Error(`"${key}" is too long (maximum ${maxLength} characters).`);
  return trimmed;
}

function requiredString(value, key, maxLength) {
  const string = optionalString(value, key, maxLength);
  if (string === undefined) throw new Error(`"${key}" is required.`);
  return string;
}

function stringArray(value, key, maxItems, maxLength) {
  if (value === undefined || value === null) return undefined;
  if (!Array.isArray(value)) throw new Error(`"${key}" must be an array of strings.`);
  if (value.length > maxItems) throw new Error(`"${key}" supports at most ${maxItems} items.`);
  const list = [];
  for (let index = 0; index < value.length; index += 1) {
    const item = value[index];
    if (typeof item !== 'string') throw new Error(`"${key}[${index}]" must be a string.`);
    const trimmed = item.trim();
    if (trimmed === '') continue;
    if (trimmed.length > maxLength) throw new Error(`"${key}[${index}]" is too long (maximum ${maxLength} characters).`);
    list.push(trimmed);
  }
  return list.length > 0 ? list : undefined;
}

function normalizeTable(table, sectionIndex) {
  if (table === undefined || table === null) return undefined;
  if (typeof table !== 'object' || Array.isArray(table)) {
    throw new Error(`sections[${sectionIndex}].table must be an object with columns and rows.`);
  }
  if (!Array.isArray(table.columns) || table.columns.length === 0) {
    throw new Error(`sections[${sectionIndex}].table.columns must be a non-empty array.`);
  }
  if (table.columns.length > 10) {
    throw new Error(`sections[${sectionIndex}].table supports at most 10 columns.`);
  }
  const columns = table.columns.map((column, index) => {
    if (typeof column !== 'string') throw new Error(`sections[${sectionIndex}].table.columns[${index}] must be a string.`);
    const trimmed = column.trim();
    if (trimmed === '') throw new Error(`sections[${sectionIndex}].table.columns[${index}] must not be empty.`);
    if (trimmed.length > 120) throw new Error(`sections[${sectionIndex}].table.columns[${index}] is too long.`);
    return trimmed;
  });
  if (!Array.isArray(table.rows)) {
    throw new Error(`sections[${sectionIndex}].table.rows must be an array.`);
  }
  if (table.rows.length > 500) {
    throw new Error(`sections[${sectionIndex}].table supports at most 500 rows.`);
  }
  const rows = table.rows.map((row, rowIndex) => {
    if (!Array.isArray(row)) throw new Error(`sections[${sectionIndex}].table.rows[${rowIndex}] must be an array.`);
    if (row.length !== columns.length) {
      throw new Error(`sections[${sectionIndex}].table.rows[${rowIndex}] must have exactly ${columns.length} cells.`);
    }
    return row.map((cell, cellIndex) => {
      if (cell === null || cell === undefined) return '';
      if (typeof cell === 'number') {
        if (!Number.isFinite(cell)) throw new Error(`sections[${sectionIndex}].table.rows[${rowIndex}][${cellIndex}] must be finite.`);
        return cell;
      }
      if (typeof cell === 'boolean') return cell ? 'true' : 'false';
      if (typeof cell !== 'string') {
        throw new Error(`sections[${sectionIndex}].table.rows[${rowIndex}][${cellIndex}] must be a string or number.`);
      }
      if (cell.length > 2000) throw new Error(`sections[${sectionIndex}].table.rows[${rowIndex}][${cellIndex}] is too long.`);
      return cell;
    });
  });
  return { columns, rows };
}

export function normalizeReport(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Report must be an object.');
  }
  const report = {
    title: requiredString(input.title, 'title', 300),
    generatedAt: optionalString(input.generatedAt, 'generatedAt', 80) ?? new Date().toISOString(),
  };
  const subtitle = optionalString(input.subtitle, 'subtitle', 300);
  const author = optionalString(input.author, 'author', 200);
  const summary = optionalString(input.summary, 'summary', 20000);
  if (subtitle) report.subtitle = subtitle;
  if (author) report.author = author;
  if (summary) report.summary = summary;

  if (!Array.isArray(input.sections) || input.sections.length === 0) {
    throw new Error('"sections" must be a non-empty array.');
  }
  if (input.sections.length > 40) throw new Error('"sections" supports at most 40 sections.');
  report.sections = input.sections.map((section, index) => {
    if (!section || typeof section !== 'object' || Array.isArray(section)) {
      throw new Error(`sections[${index}] must be an object.`);
    }
    const normalized = { heading: requiredString(section.heading, `sections[${index}].heading`, 200) };
    const paragraphs = stringArray(section.paragraphs, `sections[${index}].paragraphs`, 60, 10000);
    const bullets = stringArray(section.bullets, `sections[${index}].bullets`, 80, 3000);
    const note = optionalString(section.note, `sections[${index}].note`, 3000);
    const table = normalizeTable(section.table, index);
    if (paragraphs) normalized.paragraphs = paragraphs;
    if (bullets) normalized.bullets = bullets;
    if (table) normalized.table = table;
    if (note) normalized.note = note;
    if (!paragraphs && !bullets && !table && !note) {
      throw new Error(`sections[${index}] must contain paragraphs, bullets, a table, or a note.`);
    }
    return normalized;
  });

  const assumptions = stringArray(input.assumptions, 'assumptions', 60, 3000);
  const sources = stringArray(input.sources, 'sources', 60, 3000);
  const disclaimer = optionalString(input.disclaimer, 'disclaimer', 3000);
  if (assumptions) report.assumptions = assumptions;
  if (sources) report.sources = sources;
  if (disclaimer) report.disclaimer = disclaimer;
  return report;
}

function isChineseReport(report) {
  const text = [
    report.title,
    report.subtitle,
    report.summary,
    ...report.sections.map((section) => section.heading),
  ].filter(Boolean).join(' ');
  return /[\u3400-\u9fff]/.test(text);
}

function escapeMarkdownCell(value) {
  return String(value).replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function markdownTable(table) {
  const lines = [];
  lines.push(`| ${table.columns.map(escapeMarkdownCell).join(' | ')} |`);
  lines.push(`| ${table.columns.map(() => '---').join(' | ')} |`);
  for (const row of table.rows) {
    lines.push(`| ${row.map(escapeMarkdownCell).join(' | ')} |`);
  }
  return lines.join('\n');
}

export function buildReportMarkdown(input) {
  const report = normalizeReport(input);
  const zh = isChineseReport(report);
  const lines = [`# ${report.title}`];
  if (report.subtitle) lines.push('', `*${report.subtitle}*`);
  const meta = [];
  if (report.author) meta.push(zh ? `作者：${report.author}` : `Author: ${report.author}`);
  meta.push(zh ? `生成时间：${report.generatedAt}` : `Generated: ${report.generatedAt}`);
  lines.push('', meta.join(' | '));
  if (report.summary) lines.push('', zh ? '## 摘要' : '## Summary', '', report.summary);

  for (const section of report.sections) {
    lines.push('', `## ${section.heading}`);
    if (section.paragraphs) {
      for (const paragraph of section.paragraphs) lines.push('', paragraph);
    }
    if (section.bullets) {
      lines.push('');
      for (const bullet of section.bullets) lines.push(`- ${bullet}`);
    }
    if (section.table) lines.push('', markdownTable(section.table));
    if (section.note) lines.push('', `> ${section.note}`);
  }

  if (report.assumptions) {
    lines.push('', zh ? '## 假设与口径' : '## Assumptions');
    for (const item of report.assumptions) lines.push(`- ${item}`);
  }
  if (report.sources) {
    lines.push('', zh ? '## 数据来源' : '## Sources');
    for (const item of report.sources) lines.push(`- ${item}`);
  }
  if (report.disclaimer) lines.push('', '---', '', `*${report.disclaimer}*`);
  return lines.join('\n');
}

function detectFont(report) {
  return isChineseReport(report) ? 'Microsoft YaHei' : 'Calibri';
}

async function buildDocx(report) {
  const {
    Document,
    Packer,
    Paragraph,
    TextRun,
    HeadingLevel,
    Table,
    TableRow,
    TableCell,
    WidthType,
    BorderStyle,
    AlignmentType,
  } = await import('docx');
  const zh = isChineseReport(report);
  const font = detectFont(report);
  const children = [];
  children.push(new Paragraph({
    children: [new TextRun({ text: report.title, bold: true, size: 40, color: '1F2937', font })],
    spacing: { after: 160 },
  }));
  if (report.subtitle) {
    children.push(new Paragraph({
      children: [new TextRun({ text: report.subtitle, italics: true, size: 26, color: '4B5563', font })],
      spacing: { after: 140 },
    }));
  }
  const meta = [];
  if (report.author) meta.push(zh ? `作者：${report.author}` : `Author: ${report.author}`);
  meta.push(zh ? `生成时间：${report.generatedAt}` : `Generated: ${report.generatedAt}`);
  children.push(new Paragraph({
    children: [new TextRun({ text: meta.join('  |  '), size: 20, color: '6B7280', font })],
    spacing: { after: 240 },
  }));

  if (report.summary) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: zh ? '摘要' : 'Summary', bold: true, font })] }));
    children.push(new Paragraph({ children: [new TextRun({ text: report.summary, font, size: 22 })], spacing: { after: 200 } }));
  }

  const border = { style: BorderStyle.SINGLE, size: 4, color: 'D1D5DB' };
  for (const section of report.sections) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: section.heading, bold: true, font })] }));
    if (section.paragraphs) {
      for (const paragraph of section.paragraphs) {
        children.push(new Paragraph({ children: [new TextRun({ text: paragraph, font, size: 22 })], spacing: { after: 120 } }));
      }
    }
    if (section.bullets) {
      for (const bullet of section.bullets) {
        children.push(new Paragraph({ children: [new TextRun({ text: bullet, font, size: 22 })], bullet: { level: 0 }, spacing: { after: 60 } }));
      }
    }
    if (section.table) {
      const width = Math.max(1, Math.floor(100 / section.table.columns.length));
      const rows = [];
      rows.push(new TableRow({
        tableHeader: true,
        children: section.table.columns.map((column) => new TableCell({
          shading: { fill: 'EEF2FF' },
          width: { size: width, type: WidthType.PERCENTAGE },
          children: [new Paragraph({ children: [new TextRun({ text: column, bold: true, font, size: 19, color: '1F2937' })] })],
        })),
      }));
      for (const row of section.table.rows) {
        rows.push(new TableRow({
          children: row.map((cell) => new TableCell({
            width: { size: width, type: WidthType.PERCENTAGE },
            children: [new Paragraph({ children: [new TextRun({ text: String(cell), font, size: 19 })] })],
          })),
        }));
      }
      children.push(new Table({ rows, width: { size: 100, type: WidthType.PERCENTAGE }, borders: { top: border, bottom: border, left: border, right: border, insideHorizontal: border, insideVertical: border } }));
    }
    if (section.note) {
      children.push(new Paragraph({
        children: [new TextRun({ text: section.note, italics: true, color: '6B7280', font, size: 19 })],
        spacing: { before: 100, after: 200 },
      }));
    }
  }

  if (report.assumptions) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: zh ? '假设与口径' : 'Assumptions', bold: true, font })] }));
    for (const item of report.assumptions) {
      children.push(new Paragraph({ children: [new TextRun({ text: item, font, size: 21 })], bullet: { level: 0 }, spacing: { after: 60 } }));
    }
  }
  if (report.sources) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: zh ? '数据来源' : 'Sources', bold: true, font })] }));
    for (const item of report.sources) {
      children.push(new Paragraph({ children: [new TextRun({ text: item, font, size: 21 })], bullet: { level: 0 }, spacing: { after: 60 } }));
    }
  }
  if (report.disclaimer) {
    children.push(new Paragraph({
      alignment: AlignmentType.LEFT,
      children: [new TextRun({ text: report.disclaimer, italics: true, color: '6B7280', font, size: 18 })],
      spacing: { before: 240 },
    }));
  }

  const document = new Document({
    creator: report.author || 'DSH Business Analysis Kit',
    title: report.title,
    description: report.subtitle || '',
    styles: {
      default: {
        document: {
          run: { font, size: 22, color: '1F2937' },
          paragraph: { spacing: { line: 320 } },
        },
      },
    },
    sections: [{ properties: {}, children }],
  });
  return Packer.toBuffer(document);
}

function slideTitle(zh, title) {
  return zh ? title : title;
}

async function buildPptx(report) {
  const pptxModule = await import('pptxgenjs');
  const PptxGenJS = pptxModule.default ?? pptxModule;
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE';
  pptx.author = report.author || 'DSH Business Analysis Kit';
  pptx.company = 'DeepSeek Harness';
  pptx.title = report.title;
  pptx.subject = report.subtitle || '';
  const zh = isChineseReport(report);
  const fontFace = detectFont(report);
  const accent = '4A65E8';
  const dark = '1F3A5F';
  const textColor = '1F2937';
  const muted = '6B7280';
  const truncationNotice = zh
    ? '内容较长，已在幻灯片中截断；完整内容请查看 Markdown / Word / Excel 版本。'
    : 'Content was truncated on this slide; see the Markdown, Word or Excel version for the full content.';

  const titleSlide = pptx.addSlide();
  titleSlide.background = { color: dark };
  titleSlide.addShape(pptx.ShapeType.rect, { x: 0.7, y: 3.45, w: 1.2, h: 0.08, fill: { color: '67C7FE' }, line: { color: '67C7FE' } });
  titleSlide.addText(report.title, { x: 0.7, y: 1.45, w: 11.9, h: 1.6, fontSize: 34, bold: true, color: 'FFFFFF', fontFace, valign: 'middle' });
  if (report.subtitle) {
    titleSlide.addText(report.subtitle, { x: 0.7, y: 3.75, w: 11.9, h: 0.8, fontSize: 18, color: 'D7E3F4', fontFace });
  }
  const meta = [];
  if (report.author) meta.push(report.author);
  meta.push(report.generatedAt);
  titleSlide.addText(meta.join('  |  '), { x: 0.7, y: 5.6, w: 11.9, h: 0.5, fontSize: 11, color: 'AFC4E3', fontFace });
  titleSlide.addText('DSH Business Analysis Kit', { x: 0.7, y: 6.55, w: 11.9, h: 0.35, fontSize: 10, color: '8FA8CC', fontFace });

  if (report.summary) {
    const slide = pptx.addSlide();
    slide.addText(zh ? '摘要' : 'Summary', { x: 0.55, y: 0.35, w: 12.2, h: 0.55, fontSize: 24, bold: true, color: textColor, fontFace });
    const truncated = report.summary.length > 1600;
    slide.addText(`${report.summary.slice(0, 1600)}${truncated ? ' …' : ''}`, { x: 0.55, y: 1.05, w: 12.2, h: truncated ? 5.5 : 5.95, fontSize: 14, color: textColor, fontFace, valign: 'top', breakLine: false });
    if (truncated) slide.addText(truncationNotice, { x: 0.55, y: 6.75, w: 12.2, h: 0.35, fontSize: 9, color: muted, fontFace });
  }

  for (const section of report.sections) {
    const body = [
      ...(section.paragraphs || []),
      ...((section.bullets || []).map((bullet) => `• ${bullet}`)),
    ].join('\n\n');
    if (body) {
      const slide = pptx.addSlide();
      slide.addText(section.heading, { x: 0.55, y: 0.32, w: 12.2, h: 0.55, fontSize: 22, bold: true, color: textColor, fontFace });
      const truncated = body.length > 1800;
      slide.addText(`${body.slice(0, 1800)}${truncated ? ' …' : ''}`, { x: 0.55, y: 1.02, w: 12.2, h: truncated ? 5.5 : 5.9, fontSize: 13, color: textColor, fontFace, valign: 'top' });
      if (truncated) slide.addText(truncationNotice, { x: 0.55, y: 6.75, w: 12.2, h: 0.35, fontSize: 9, color: muted, fontFace });
    }
    if (section.table) {
      const slide = pptx.addSlide();
      slide.addText(section.heading, { x: 0.55, y: 0.32, w: 12.2, h: 0.55, fontSize: 22, bold: true, color: textColor, fontFace });
      const maxRows = 12;
      const header = section.table.columns.map((column) => ({
        text: column,
        options: { bold: true, color: 'FFFFFF', fill: { color: accent }, fontFace, fontSize: 10 },
      }));
      const rows = [header];
      for (const row of section.table.rows.slice(0, maxRows)) {
        rows.push(row.map((cell) => ({ text: String(cell), options: { color: textColor, fontFace, fontSize: 9 } })));
      }
      if (section.table.rows.length > maxRows) {
        slide.addText(zh ? `仅显示前 ${maxRows} 行，完整数据请查看 Markdown / Word / Excel 版本。` : `Showing the first ${maxRows} rows; see the Markdown, Word, or Excel version for the full table.`, { x: 0.55, y: 6.85, w: 12.2, h: 0.35, fontSize: 9, color: muted, fontFace });
      }
      slide.addTable(rows, {
        x: 0.55,
        y: 1.02,
        w: 12.2,
        colW: Array(section.table.columns.length).fill(12.2 / section.table.columns.length),
        rowH: 0.32,
        border: { type: 'solid', color: 'D1D5DB', pt: 1 },
        valign: 'middle',
        autoPage: false,
      });
    }
    if (section.note) {
      const slide = pptx.addSlide();
      slide.addText(section.heading, { x: 0.55, y: 0.32, w: 12.2, h: 0.55, fontSize: 22, bold: true, color: textColor, fontFace });
      slide.addText(section.note.slice(0, 1800), { x: 0.55, y: 1.05, w: 12.2, h: 5.8, fontSize: 14, color: textColor, fontFace, valign: 'top' });
    }
  }

  const notes = [];
  if (report.assumptions) notes.push(...report.assumptions.map((item) => `• ${item}`));
  if (report.sources) notes.push(...report.sources.map((item) => `• ${item}`));
  if (report.disclaimer) notes.push(report.disclaimer);
  if (notes.length > 0) {
    const slide = pptx.addSlide();
    slide.addText(zh ? '假设、来源与免责声明' : 'Assumptions, sources and disclaimer', { x: 0.55, y: 0.32, w: 12.2, h: 0.55, fontSize: 22, bold: true, color: textColor, fontFace });
    const notesText = notes.join('\n\n');
    const truncated = notesText.length > 2200;
    slide.addText(`${notesText.slice(0, 2200)}${truncated ? ' …' : ''}`, { x: 0.55, y: 1.05, w: 12.2, h: truncated ? 5.5 : 5.8, fontSize: 12, color: textColor, fontFace, valign: 'top' });
    if (truncated) slide.addText(truncationNotice, { x: 0.55, y: 6.75, w: 12.2, h: 0.35, fontSize: 9, color: muted, fontFace });
  }

  const buffer = await pptx.write({ outputType: 'nodebuffer' });
  return Buffer.from(buffer);
}

function safeSheetName(name, used) {
  let base = String(name).replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 28) || 'Table';
  let candidate = base;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, 28 - suffix.length)}${suffix}`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

async function buildXlsx(report) {
  const excelModule = await import('exceljs');
  const ExcelJS = excelModule.default ?? excelModule;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = report.author || 'DSH Business Analysis Kit';
  workbook.title = report.title;
  workbook.description = report.subtitle || '';
  try { workbook.created = new Date(report.generatedAt); } catch { /* keep default */ }
  const zh = isChineseReport(report);
  const overview = workbook.addWorksheet(zh ? '报告概览' : 'Overview');
  overview.columns = [{ width: 28 }, { width: 110 }];
  const addRow = (sheet, label, value, options = {}) => {
    const row = sheet.addRow([label, value ?? '']);
    if (options.bold) row.font = { bold: true };
    if (options.fill) {
      row.eachCell((cell) => { cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: options.fill } }; });
    }
    row.alignment = { vertical: 'top', wrapText: true };
    return row;
  };
  const titleRow = overview.addRow([report.title, '']);
  titleRow.font = { bold: true, size: 18 };
  overview.mergeCells(titleRow.number, 1, titleRow.number, 2);
  if (report.subtitle) addRow(overview, '', report.subtitle);
  if (report.author) addRow(overview, zh ? '作者' : 'Author', report.author);
  addRow(overview, zh ? '生成时间' : 'Generated', report.generatedAt);
  if (report.summary) {
    addRow(overview, zh ? '摘要' : 'Summary', report.summary, { bold: true });
  }

  const usedNames = new Set([(zh ? '报告概览' : 'Overview').toLowerCase()]);
  let tableIndex = 0;
  for (const section of report.sections) {
    addRow(overview, section.heading, '', { bold: true, fill: 'FFEEF2FF' });
    if (section.paragraphs) for (const paragraph of section.paragraphs) addRow(overview, '', paragraph);
    if (section.bullets) for (const bullet of section.bullets) addRow(overview, '', `• ${bullet}`);
    if (section.note) addRow(overview, '', section.note);
    if (section.table) {
      tableIndex += 1;
      const sheetName = safeSheetName(`${zh ? '表' : 'Table'}${tableIndex} ${section.heading}`, usedNames);
      const sheet = workbook.addWorksheet(sheetName);
      const header = sheet.addRow(section.table.columns);
      header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      header.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF4A65E8' } };
      });
      for (const row of section.table.rows) sheet.addRow(row);
      for (let index = 0; index < section.table.columns.length; index += 1) {
        let maxLength = String(section.table.columns[index]).length;
        for (const row of section.table.rows) maxLength = Math.max(maxLength, String(row[index] ?? '').length);
        sheet.getColumn(index + 1).width = Math.min(50, Math.max(12, maxLength + 2));
      }
      addRow(overview, section.heading, zh ? `见工作表“${sheetName}”` : `See worksheet "${sheetName}"`);
    }
  }

  if (report.assumptions) {
    addRow(overview, zh ? '假设与口径' : 'Assumptions', '', { bold: true, fill: 'FFEEF2FF' });
    for (const item of report.assumptions) addRow(overview, '', `• ${item}`);
  }
  if (report.sources) {
    addRow(overview, zh ? '数据来源' : 'Sources', '', { bold: true, fill: 'FFEEF2FF' });
    for (const item of report.sources) addRow(overview, '', `• ${item}`);
  }
  if (report.disclaimer) addRow(overview, zh ? '免责声明' : 'Disclaimer', report.disclaimer);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

function detectExtension(format) {
  const info = FORMATS[format];
  if (!info) throw new Error(`Unsupported report format "${format}". Use one of: ${REPORT_FORMATS.join(', ')}.`);
  return info;
}

export async function generateReport(input, format = 'markdown') {
  const info = detectExtension(format);
  const report = normalizeReport(input);
  let bytes;
  if (format === 'markdown') {
    bytes = Buffer.from(buildReportMarkdown(report), 'utf8');
  } else if (format === 'json') {
    bytes = Buffer.from(`${JSON.stringify(report, null, 2)}\n`, 'utf8');
  } else if (format === 'docx') {
    bytes = Buffer.from(await buildDocx(report));
  } else if (format === 'pptx') {
    bytes = Buffer.from(await buildPptx(report));
  } else {
    bytes = Buffer.from(await buildXlsx(report));
  }
  return {
    format,
    extension: info.extension,
    mime: info.mime,
    bytes,
    report,
  };
}

export function sanitizeReportBaseName(input, fallback = 'business-analysis-report') {
  let name = typeof input === 'string' ? input.trim() : '';
  name = name.replace(/\.[A-Za-z0-9]{1,8}$/, '');
  name = name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim();
  name = name.replace(/[. ]+$/g, '');
  if (name === '') name = fallback;
  if (name.length > 100) name = name.slice(0, 100).trim();
  return name;
}

export function reportFilename(format, inputName, date = new Date()) {
  const info = detectExtension(format);
  const stamp = date.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const base = sanitizeReportBaseName(inputName, 'business-analysis-report');
  return `${base}-${stamp}.${info.extension}`;
}

export function reportFileMeta(format) {
  const info = detectExtension(format);
  return { extension: info.extension, mime: info.mime };
}
