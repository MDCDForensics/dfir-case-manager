import Link from "next/link";
import { Card } from "@/components/Field";
import { requireUser } from "@/lib/session";

export default async function HelpPage() {
  await requireUser();

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <h1 className="font-display text-3xl">DFIR Case Manager Guide</h1>
        <p className="mt-2 text-slate-600">
          Local offline case management for corporate DFIR labs. Use browser search (Ctrl/Cmd+F) to
          jump to a topic.
        </p>
      </div>

      <nav className="rounded border border-slate-200 bg-slate-50 p-4 text-sm">
        <p className="mb-2 font-medium text-slate-800">On this page</p>
        <ul className="grid gap-1 sm:grid-cols-2">
          {[
            ["getting-started", "Getting started"],
            ["navigation", "Navigation"],
            ["intake", "New intake / cases"],
            ["evidence", "Evidence & COC"],
            ["progress", "Case progress & tasks"],
            ["tools", "Tools & testing"],
            ["admin", "Administration"],
            ["intake-fields", "Intake field labels"],
            ["exams-notes", "Examinations & notes"],
            ["inventory", "Inventory & audits"],
            ["exports", "Exports & labels"],
          ].map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="text-teal-900 underline">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="getting-started" className="space-y-3">
        <h2 className="font-display text-2xl">Getting started</h2>
        <Card>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
            <li>Sign in with your lab credentials from the login page.</li>
            <li>
              System Admins should set the LAN base URL under{" "}
              <Link href="/admin" className="underline">
                Administration
              </Link>{" "}
              so evidence label QR codes resolve on your network.
            </li>
            <li>
              Seed dropdown catalogs (case type, device type, image type, COC parties/purposes)
              from the footer <strong>Dropdown catalogs</strong> link (System Admin) or add values
              inline while working.
            </li>
            <li>
              Create a case with{" "}
              <Link href="/cases/new" className="underline">
                New intake
              </Link>
              , then open the case to add evidence.
            </li>
          </ol>
        </Card>
      </section>

      <section id="navigation" className="space-y-3">
        <h2 className="font-display text-2xl">Navigation</h2>
        <Card>
          <ul className="space-y-2 text-sm text-slate-700">
            <li>
              <strong>Dashboard</strong> — assigned and recent work.
            </li>
            <li>
              <strong>Cases</strong> — case index; open a case for details, evidence, and progress.
            </li>
            <li>
              <strong>Evidence</strong> — global evidence list with In lab / Returned filters and
              CSV export.
            </li>
            <li>
              <strong>Tools</strong> — ISO-style software/hardware catalog, protocols, and pass/fail
              tests.
            </li>
            <li>
              <strong>Footer</strong> — Help for everyone; Dropdown catalogs, Intake fields, Audit
              log, and Administration for System Admins only.
            </li>
          </ul>
        </Card>
      </section>

      <section id="intake" className="space-y-3">
        <h2 className="font-display text-2xl">New intake / cases</h2>
        <Card>
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Intake creates the <strong>case first</strong>. Evidence and chain of custody are not
              collected on the intake form.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Choose a case type from the catalog (or add a new type from the dropdown).</li>
              <li>
                Section titles and field labels (e.g. rename Subject name to Suspect) are controlled
                under footer <strong>Intake fields</strong>. Custom fields can be added there too.
              </li>
              <li>
                Download the intake Word template, send it to a requestor, then import the completed
                DOCX to auto-fill fields. Attach supporting files with a note; SHA256 is stored for
                each upload.
              </li>
              <li>
                After submit, case fields are read-only until you click <strong>Edit case</strong>.
              </li>
              <li>
                The badge next to the case number shows the <strong>current workflow task</strong>,
                not a separate status dropdown.
              </li>
            </ul>
          </div>
        </Card>
      </section>

      <section id="evidence" className="space-y-3">
        <h2 className="font-display text-2xl">Evidence & chain of custody</h2>
        <Card>
          <div className="space-y-3 text-sm text-slate-700">
            <p>Add evidence from the case page. Each item has its own record:</p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Manufacturer, model, device type, locker location, property/service tags</li>
              <li>Forensic image details including MD5 and SHA256, plus Synology/UNC path links</li>
              <li>Photographs with click-to-enlarge gallery</li>
              <li>Timestamped notes with author</li>
              <li>
                <strong>Internal COC</strong> — from the case Evidence section use{" "}
                <strong>Movement</strong> (select items → Next → Object Item/Image, Location,
                parties, signature → Add Movement). The form shows each item’s previously documented
                location. Location uses hierarchical locker slots from Dropdown catalogs (e.g. Locker
                1 › A1). Use <strong>Log</strong> for the combined evidence log. Evidence pages are
                read-only until you click Edit.
              </li>
            </ul>
            <p>
              Mark items Returned when devices leave the lab. Filter the Evidence tab for audits so
              returned devices are excluded or reviewed separately. Export COC PDF (signatures
              included) or full case PDF from the evidence/case pages.
            </p>
          </div>
        </Card>
      </section>

      <section id="progress" className="space-y-3">
        <h2 className="font-display text-2xl">Case progress & tasks</h2>
        <Card>
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              The progress bar at the top of a case is the workflow. Colors:{" "}
              <span className="text-rose-700">red = not started</span>,{" "}
              <span className="text-amber-700">amber = current</span>,{" "}
              <span className="text-emerald-700">green = complete</span>.
            </p>
            <p>
              Click the progress bar to expand start/completion times and task actions. Peer review
              tasks cannot be completed by the assigned examiner.
            </p>
          </div>
        </Card>
      </section>

      <section id="tools" className="space-y-3">
        <h2 className="font-display text-2xl">Tools & testing</h2>
        <Card>
          <p className="text-sm text-slate-700">
            Maintain an empty-by-default catalog of software and hardware entities, define testing
            protocols, and log pass/fail results. System Admins can hard-delete entities and test
            results; other lab users can retire items from the catalog.
          </p>
        </Card>
      </section>

      <section id="admin" className="space-y-3">
        <h2 className="font-display text-2xl">Administration</h2>
        <Card>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>Create and delete users (linked users are deactivated instead of hard-deleted).</li>
            <li>Set APP_BASE_URL for label QR codes on the LAN.</li>
            <li>Run rolling backups and restore from a backup archive.</li>
            <li>
              <strong>Dropdown catalogs</strong> — case/device/image types, COC parties, and
              hierarchical evidence locations (category + slots).
            </li>
            <li>Review the audit log of user actions.</li>
          </ul>
        </Card>
      </section>

      <section id="intake-fields" className="space-y-3">
        <h2 className="font-display text-2xl">Intake field labels</h2>
        <Card>
          <div className="space-y-3 text-sm text-slate-700">
            <p>
              Open <strong>Intake fields</strong> in the footer (System Admin). Each intake section
              (Case details, Requestor, Subject, Scope) has a renameable title and fields.
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>
                Change a label (for example Subject name → Suspect) and click Save — New intake and
                case views use the new wording.
              </li>
              <li>Disable a built-in field to hide it without deleting historical data.</li>
              <li>
                Add custom fields (text, long text, date, email, checkbox). Values are stored with
                the case and appear on intake and case detail.
              </li>
            </ul>
          </div>
        </Card>
      </section>

      <section id="exams-notes" className="space-y-3">
        <h2 className="font-display text-2xl">Examinations & notes</h2>
        <Card>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
            <li>
              On an evidence item, create an <strong>Examination</strong> with examiner, tools from
              the lab catalog, synopsis, device specs, and contemporaneous notes.
            </li>
            <li>
              Case, evidence, and exam notes support an Action label and optional{" "}
              <strong>Note templates</strong> (footer for admins/examiners).
            </li>
            <li>
              Case notes may be marked privileged (lab only). The case <strong>Activity</strong>{" "}
              panel lists recent actions on that investigation.
            </li>
            <li>
              <strong>Subsequent submission</strong> on the case page records additional evidence
              batches after original intake (including on closed cases).
            </li>
            <li>
              Property/service tag fields warn when the same identifier already exists on another
              evidence item.
            </li>
          </ul>
        </Card>
      </section>

      <section id="inventory" className="space-y-3">
        <h2 className="font-display text-2xl">Inventory & audits</h2>
        <Card>
          <p className="text-sm text-slate-700">
            Use <strong>Explore</strong> on the case Evidence section to open the inventory table:
            locker index vs last COC location, submission batch, exam counts, and CSV export. Rows
            are flagged when the locker index does not match the last documented movement location.
          </p>
        </Card>
      </section>

      <section id="exports" className="space-y-3">
        <h2 className="font-display text-2xl">Exports & labels</h2>
        <Card>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>Case PDF — case details, tasks with times, evidence, internal COC + signatures</li>
            <li>Evidence COC PDF — movement log with embedded signatures</li>
            <li>Evidence CSV — global inventory (respects In lab / Returned filter)</li>
            <li>Print label — QR linking to the evidence record using the configured base URL</li>
          </ul>
        </Card>
      </section>
    </div>
  );
}
