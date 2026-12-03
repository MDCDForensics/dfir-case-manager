import { Field, TextArea, TextInput } from "@/components/Field";
import { SelectOrAdd } from "@/components/SelectOrAdd";

export type IntakeField = {
  fieldKey: string;
  label: string;
  fieldType: string;
  required: boolean;
  enabled: boolean;
  builtin: boolean;
  helpText: string | null;
};

export type IntakeSection = {
  id: string;
  key: string;
  title: string;
  fields: IntakeField[];
};

type CaseTypeOption = { id: string; value: string };

type Values = Record<string, string | boolean | null | undefined>;

export function IntakeFormFields({
  sections,
  caseTypes,
  values = {},
  defaults,
}: {
  sections: IntakeSection[];
  caseTypes: CaseTypeOption[];
  values?: Values;
  defaults?: { name?: string; email?: string };
}) {
  return (
    <>
      {sections.map((section) => {
        const fields = section.fields.filter((f) => f.enabled);
        if (fields.length === 0) return null;
        return (
          <section
            key={section.id}
            className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm"
          >
            <h2 className="mb-4 text-lg font-semibold text-slate-900">{section.title}</h2>
            <div
              className={
                section.key === "SCOPE"
                  ? "space-y-4"
                  : "grid gap-4 sm:grid-cols-2"
              }
            >
              {fields.map((field) => (
                <FieldBlock
                  key={field.fieldKey}
                  field={field}
                  caseTypes={caseTypes}
                  value={values[field.fieldKey]}
                  defaults={defaults}
                  wide={section.key === "SCOPE" || field.fieldType === "textarea"}
                />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function FieldBlock({
  field,
  caseTypes,
  value,
  defaults,
  wide,
}: {
  field: IntakeField;
  caseTypes: CaseTypeOption[];
  value: string | boolean | null | undefined;
  defaults?: { name?: string; email?: string };
  wide?: boolean;
}) {
  const str =
    value == null || value === false
      ? ""
      : value === true
        ? "on"
        : String(value);

  if (field.fieldKey === "caseType") {
    return (
      <div className={wide ? "sm:col-span-2" : undefined}>
        <SelectOrAdd
          label={field.label}
          name="caseType"
          newName="newCaseType"
          required={field.required}
          options={caseTypes.map((t) => t.value)}
          defaultValue={str || caseTypes[0]?.value || ""}
          addLabel="Add new case type…"
          newPlaceholder="e.g. Insider Threat"
        />
      </div>
    );
  }

  if (field.fieldType === "checkbox" || field.fieldKey === "urgent") {
    return (
      <label className={`flex items-end gap-2 pb-2 text-sm ${wide ? "sm:col-span-2" : ""}`}>
        <input
          type="checkbox"
          name={field.fieldKey}
          className="size-4"
          defaultChecked={value === true || value === "on" || value === "true"}
        />
        <span className="font-medium text-slate-700">{field.label}</span>
      </label>
    );
  }

  if (field.fieldType === "textarea") {
    return (
      <div className={wide ? "sm:col-span-2" : undefined}>
        <Field label={field.label} required={field.required}>
          <TextArea
            name={field.fieldKey}
            required={field.required}
            rows={field.fieldKey === "synopsis" ? 4 : 3}
            defaultValue={str}
          />
        </Field>
      </div>
    );
  }

  let defaultValue = str;
  if (!defaultValue && field.fieldKey === "requestorName" && defaults?.name) {
    defaultValue = defaults.name;
  }
  if (!defaultValue && field.fieldKey === "requestorEmail" && defaults?.email) {
    defaultValue = defaults.email;
  }

  const inputType =
    field.fieldType === "email"
      ? "email"
      : field.fieldType === "date"
        ? "date"
        : "text";

  // Dates stored as ISO — show YYYY-MM-DD
  if (field.fieldType === "date" && defaultValue.includes("T")) {
    defaultValue = defaultValue.slice(0, 10);
  }

  return (
    <div className={wide ? "sm:col-span-2" : undefined}>
      <Field label={field.label} required={field.required}>
        <TextInput
          name={field.fieldKey}
          type={inputType}
          required={field.required}
          defaultValue={defaultValue}
        />
      </Field>
      {field.helpText ? <p className="mt-1 text-xs text-slate-500">{field.helpText}</p> : null}
    </div>
  );
}

/** Read-only display of intake fields using configured labels. */
export function IntakeFieldSummary({
  sections,
  values,
}: {
  sections: IntakeSection[];
  values: Values;
}) {
  return (
    <div className="space-y-6">
      {sections.map((section) => {
        const fields = section.fields.filter((f) => f.enabled && f.fieldKey !== "urgent");
        if (fields.length === 0) return null;
        return (
          <div key={section.id}>
            <h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
              {section.title}
            </h3>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              {fields.map((field) => {
                let display = values[field.fieldKey];
                if (display == null || display === "") display = "—";
                else if (typeof display === "boolean") display = display ? "Yes" : "No";
                else if (field.fieldType === "date" && String(display).includes("T")) {
                  display = String(display).slice(0, 10);
                }
                return (
                  <div
                    key={field.fieldKey}
                    className={field.fieldType === "textarea" ? "sm:col-span-2" : undefined}
                  >
                    <dt className="text-slate-500">{field.label}</dt>
                    <dd className="whitespace-pre-wrap text-slate-900">{String(display)}</dd>
                  </div>
                );
              })}
            </dl>
          </div>
        );
      })}
    </div>
  );
}
