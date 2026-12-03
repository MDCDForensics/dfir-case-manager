import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  BorderStyle,
} from "docx";
import mammoth from "mammoth";

export type IntakeFormFields = {
  caseType: string;
  urgent: boolean;
  requestorName: string;
  requestorPhone: string;
  requestorEmail: string;
  requestorAddress: string;
  incidentDate: string;
  organization: string;
  division: string;
  subjectName: string;
  subjectEmployeeId: string;
  subjectWorkLocation: string;
  subjectBu: string;
  subjectRole: string;
  sensitiveDataExpected: string;
  synopsis: string;
  questions: string;
};

const FIELD_LABELS: { key: keyof IntakeFormFields; label: string; multiline?: boolean }[] = [
  { key: "caseType", label: "Case Type" },
  { key: "urgent", label: "Urgent (Yes/No)" },
  { key: "requestorName", label: "Requestor Name" },
  { key: "requestorPhone", label: "Requestor Phone" },
  { key: "requestorEmail", label: "Requestor Email" },
  { key: "requestorAddress", label: "Requestor Address" },
  { key: "incidentDate", label: "Incident Date (YYYY-MM-DD)" },
  { key: "organization", label: "Organization" },
  { key: "division", label: "Division" },
  { key: "subjectName", label: "Subject Name" },
  { key: "subjectEmployeeId", label: "Subject Employee ID" },
  { key: "subjectWorkLocation", label: "Subject Work Location" },
  { key: "subjectBu", label: "Subject Business Unit" },
  { key: "subjectRole", label: "Subject Role" },
  { key: "sensitiveDataExpected", label: "Sensitive Data Expected" },
  { key: "synopsis", label: "Synopsis", multiline: true },
  { key: "questions", label: "Questions", multiline: true },
];

function line(text: string, opts?: { bold?: boolean; size?: number }) {
  return new Paragraph({
    children: [
      new TextRun({
        text,
        bold: opts?.bold,
        size: opts?.size || 22,
        font: "Calibri",
      }),
    ],
    spacing: { after: 120 },
  });
}

export async function buildIntakeTemplateDocx() {
  const children: Paragraph[] = [
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      children: [new TextRun({ text: "DFIR Case Intake Form", bold: true, size: 32 })],
      spacing: { after: 200 },
    }),
    line(
      "Complete the fields below and return this document. Import it on New intake to auto-fill the case form. Keep the labels exactly as written.",
      { size: 20 }
    ),
    new Paragraph({
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "999999", space: 8 } },
      children: [],
      spacing: { after: 200 },
    }),
  ];

  for (const f of FIELD_LABELS) {
    children.push(line(`${f.label}:`, { bold: true }));
    if (f.multiline) {
      children.push(line(""));
      children.push(line(""));
      children.push(line(""));
    } else if (f.key === "urgent") {
      children.push(line("No"));
    } else {
      children.push(line(""));
    }
  }

  const doc = new Document({
    sections: [{ children }],
  });
  return Packer.toBuffer(doc);
}

function extractBetween(text: string, startLabel: string, endLabel?: string) {
  const start = text.indexOf(startLabel);
  if (start < 0) return "";
  const from = start + startLabel.length;
  const end = endLabel ? text.indexOf(endLabel, from) : -1;
  const chunk = (end >= 0 ? text.slice(from, end) : text.slice(from)).trim();
  return chunk.replace(/^\n+|\n+$/g, "").trim();
}

export async function parseIntakeDocx(buffer: Buffer): Promise<Partial<IntakeFormFields>> {
  const { value } = await mammoth.extractRawText({ buffer });
  const text = value.replace(/\r\n/g, "\n");

  const get = (label: string, next?: string) => extractBetween(text, `${label}:`, next ? `${next}:` : undefined);

  const urgentRaw = get("Urgent (Yes/No)", "Requestor Name").toLowerCase();
  return {
    caseType: get("Case Type", "Urgent (Yes/No)"),
    urgent: urgentRaw.startsWith("y") || urgentRaw === "true" || urgentRaw === "urgent",
    requestorName: get("Requestor Name", "Requestor Phone"),
    requestorPhone: get("Requestor Phone", "Requestor Email"),
    requestorEmail: get("Requestor Email", "Requestor Address"),
    requestorAddress: get("Requestor Address", "Incident Date (YYYY-MM-DD)"),
    incidentDate: get("Incident Date (YYYY-MM-DD)", "Organization"),
    organization: get("Organization", "Division"),
    division: get("Division", "Subject Name"),
    subjectName: get("Subject Name", "Subject Employee ID"),
    subjectEmployeeId: get("Subject Employee ID", "Subject Work Location"),
    subjectWorkLocation: get("Subject Work Location", "Subject Business Unit"),
    subjectBu: get("Subject Business Unit", "Subject Role"),
    subjectRole: get("Subject Role", "Sensitive Data Expected"),
    sensitiveDataExpected: get("Sensitive Data Expected", "Synopsis"),
    synopsis: get("Synopsis", "Questions"),
    questions: get("Questions"),
  };
}
