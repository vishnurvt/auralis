"use client";

import { useCallback, useMemo, useState } from "react";
import { AnalysisDetails } from "@/components/AnalysisDetails";
import { Collapsible } from "@/components/Collapsible";
import { ConcernBadge } from "@/components/ConcernBadge";
import { StageAudioSection } from "@/components/StageAudioSection";
import { useAnalyzeStage } from "@/hooks/useAnalyzeStage";
import { getApiBase } from "@/lib/api";
import {
  buildEmsHandoffLine,
  buildHospitalHandoffSummary,
  dispatcherAcousticNarration,
  extractMainIssue,
  extractPatientStatus,
  fieldSummaryFromTranscript,
  hospitalPrepSuggestions,
  hospitalWhatToExpect,
  inferCallerRole,
  shortTranscriptSnippet,
  type CallerRole,
} from "@/lib/workflow-heuristics";

function TransferButtons({
  actions,
}: {
  actions: { label: string; onClick: () => void }[];
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((a) => (
        <button
          key={a.label}
          type="button"
          onClick={a.onClick}
          className="rounded-lg border border-zinc-300 bg-zinc-100 px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-200 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
        >
          {a.label}
        </button>
      ))}
    </div>
  );
}

export default function Home() {
  const apiBase = useMemo(() => getApiBase(), []);
  const dispatcher = useAnalyzeStage();
  const paramedic = useAnalyzeStage();

  const [handoffHistory, setHandoffHistory] = useState<string[]>([]);
  const [handoffNote, setHandoffNote] = useState("");

  const logHandoff = useCallback(
    (line: string) => {
      const n = handoffNote.trim();
      setHandoffHistory((h) => [...h, n ? `${line} — note: ${n}` : line]);
      setHandoffNote("");
    },
    [handoffNote]
  );

  const dispatcherRole: CallerRole | null = dispatcher.result
    ? inferCallerRole(dispatcher.result.transcript)
    : null;

  const fieldSummary = paramedic.result ? fieldSummaryFromTranscript(paramedic.result.transcript) : "";
  const patientStatus = paramedic.result ? extractPatientStatus(paramedic.result.transcript) : null;
  const hospitalHandoff =
    paramedic.result && patientStatus ? buildHospitalHandoffSummary(fieldSummary, patientStatus) : "";

  const expectLines = useMemo(
    () => hospitalWhatToExpect(dispatcher.result, paramedic.result, dispatcherRole),
    [dispatcher.result, paramedic.result, dispatcherRole]
  );

  const prepLines = useMemo(
    () => hospitalPrepSuggestions(dispatcher.result, paramedic.result),
    [dispatcher.result, paramedic.result]
  );

  return (
    <div className="min-h-full bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Auralis</h1>
            <p className="mt-1 max-w-xl text-sm text-zinc-600 dark:text-zinc-400">
              Dispatcher → Paramedic → Hospital workflow demo. Same <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-900">/analyze</code> engine;
              presentation only. Not a medical device.
            </p>
          </div>
          <div className="text-xs text-zinc-500 dark:text-zinc-500">
            API: <code className="rounded bg-zinc-100 px-1 py-0.5 dark:bg-zinc-900">{apiBase}</code>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-10 px-4 py-8">
        {/* ——— Dispatcher ——— */}
        <section className="space-y-4" aria-labelledby="dispatcher-heading">
          <h2 id="dispatcher-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            1. Dispatcher
          </h2>
          <StageAudioSection
            title="Intake audio"
            subtitle="Upload runs the same analysis pipeline. Results feed the dispatch view below."
            objectUrl={dispatcher.objectUrl}
            loading={dispatcher.loading}
            error={dispatcher.error}
            onDrop={dispatcher.onDrop}
            onFileInput={dispatcher.onFileInput}
            onLoadDemo={dispatcher.loadDemo}
          />

          {dispatcher.result && dispatcherRole && (
            <>
              <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Concern &amp; stats</h3>
                  <ConcernBadge level={dispatcher.result.fused_summary.overall_concern_level} />
                </div>
                <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  Caller role (heuristic):{" "}
                  <strong className="text-zinc-700 dark:text-zinc-200">
                    {dispatcherRole === "patient" ? "patient" : dispatcherRole === "bystander" ? "bystander" : "unknown"}
                  </strong>
                  {dispatcherRole !== "patient" && (
                    <span>
                      {" "}
                      — distress-style audio cues are framed as scene/channel context, not direct evidence about the
                      caller as patient.
                    </span>
                  )}
                </p>
                <dl className="mt-4 grid gap-2 text-xs text-zinc-600 dark:text-zinc-400 sm:grid-cols-3">
                  <div className="flex justify-between gap-2 sm:block">
                    <dt>Duration</dt>
                    <dd>{dispatcher.result.duration_seconds.toFixed(2)}s</dd>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <dt>Processing</dt>
                    <dd>{dispatcher.result.processing_ms.toFixed(0)} ms</dd>
                  </div>
                  <div className="flex justify-between gap-2 sm:block">
                    <dt>ASR model</dt>
                    <dd>{dispatcher.result.model_size}</dd>
                  </div>
                </dl>
                <div className="mt-4 rounded-xl bg-zinc-50 p-3 text-xs dark:bg-zinc-950/50">
                  <p className="font-medium text-zinc-800 dark:text-zinc-200">Audio / fusion cues (presentation)</p>
                  <ul className="mt-2 list-disc space-y-1 pl-4 text-zinc-600 dark:text-zinc-400">
                    {dispatcherAcousticNarration(dispatcher.result, dispatcherRole).map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
                <p className="mt-3 text-xs text-amber-900 dark:text-amber-200/90">
                  <strong className="font-medium">Disclaimer:</strong> {dispatcher.result.disclaimer}
                </p>
              </div>

              <div className="rounded-2xl border border-sky-200 bg-sky-50/80 p-5 shadow-sm dark:border-sky-900 dark:bg-sky-950/30">
                <h3 className="text-sm font-semibold text-sky-950 dark:text-sky-100">Dispatch summary &amp; EMS handoff</h3>
                <ul className="mt-3 space-y-2 text-sm text-sky-950/90 dark:text-sky-50/90">
                  <li>
                    <span className="font-medium text-sky-900 dark:text-sky-200">Short text: </span>
                    {shortTranscriptSnippet(dispatcher.result.transcript)}
                  </li>
                  <li>
                    <span className="font-medium text-sky-900 dark:text-sky-200">Who is speaking: </span>
                    {dispatcherRole === "patient"
                      ? "Likely the patient (heuristic)."
                      : dispatcherRole === "bystander"
                        ? "Likely a bystander (heuristic)."
                        : "Unknown / mixed (heuristic)."}
                  </li>
                  <li>
                    <span className="font-medium text-sky-900 dark:text-sky-200">Main issue: </span>
                    {extractMainIssue(dispatcher.result)}
                  </li>
                  <li>
                    <span className="font-medium text-sky-900 dark:text-sky-200">Concern level: </span>
                    {dispatcher.result.fused_summary.overall_concern_level}
                  </li>
                  <li className="border-t border-sky-200/80 pt-2 dark:border-sky-800">
                    <span className="font-medium text-sky-900 dark:text-sky-200">EMS relay: </span>
                    {buildEmsHandoffLine(dispatcher.result, dispatcherRole)}
                  </li>
                </ul>
              </div>
            </>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Transfer (dispatcher stage)</p>
            <TransferButtons
              actions={[
                { label: "Transfer dispatcher", onClick: () => logHandoff("dispatcher — transfer → dispatcher") },
                { label: "Transfer paramedic", onClick: () => logHandoff("dispatcher — transfer → paramedic") },
              ]}
            />
          </div>

          {dispatcher.result && (
            <Collapsible title="Detailed analysis (transcript + acoustics)" defaultOpen={false}>
              <AnalysisDetails result={dispatcher.result} mode="dispatcher" />
            </Collapsible>
          )}
        </section>

        {/* ——— Paramedic ——— */}
        <section className="space-y-4" aria-labelledby="paramedic-heading">
          <h2 id="paramedic-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            2. Paramedic
          </h2>
          <StageAudioSection
            title="Field audio"
            subtitle="Separate upload for the field / handoff clip. Same POST /analyze response."
            objectUrl={paramedic.objectUrl}
            loading={paramedic.loading}
            error={paramedic.error}
            onDrop={paramedic.onDrop}
            onFileInput={paramedic.onFileInput}
            onLoadDemo={paramedic.loadDemo}
          />

          {paramedic.result && (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Field summary</h3>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Heuristic: lines that look like medic report language.
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">{fieldSummary}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Patient status (from transcript)</h3>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Keyword-style extraction; demo only.</p>
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-zinc-700 dark:text-zinc-300">
                    {patientStatus?.breathing && <li>Breathing: {patientStatus.breathing}</li>}
                    {patientStatus?.condition && <li>Condition: {patientStatus.condition}</li>}
                    {patientStatus?.issues && <li>Issues: {patientStatus.issues}</li>}
                    {patientStatus?.eta && <li>{patientStatus.eta}</li>}
                    {!patientStatus?.breathing &&
                      !patientStatus?.condition &&
                      !patientStatus?.issues &&
                      !patientStatus?.eta && <li>No structured status phrases detected.</li>}
                  </ul>
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 shadow-sm dark:border-emerald-900 dark:bg-emerald-950/30">
                <h3 className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">Handoff to hospital</h3>
                <p className="mt-2 text-sm text-emerald-950/90 dark:text-emerald-50/90">{hospitalHandoff}</p>
              </div>
            </>
          )}

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Transfer (paramedic stage)</p>
            <TransferButtons
              actions={[
                { label: "Transfer paramedic", onClick: () => logHandoff("paramedic — transfer → paramedic") },
                { label: "Transfer hospital", onClick: () => logHandoff("paramedic — transfer → hospital") },
              ]}
            />
          </div>

          {paramedic.result && (
            <Collapsible title="Detailed analysis (transcript + acoustics)" defaultOpen={false}>
              <AnalysisDetails result={paramedic.result} mode="paramedic" />
            </Collapsible>
          )}
        </section>

        {/* ——— Hospital ——— */}
        <section className="space-y-4" aria-labelledby="hospital-heading">
          <h2 id="hospital-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            3. Hospital
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Built from the latest dispatcher and paramedic analyses in this session (frontend only). Raw waveform and
            tables are hidden here by design.
          </p>

          <div className="rounded-2xl border border-violet-200 bg-violet-50/80 p-5 shadow-sm dark:border-violet-900 dark:bg-violet-950/30">
            <h3 className="text-sm font-semibold text-violet-950 dark:text-violet-100">What to expect</h3>
            <ul className="mt-3 list-disc space-y-2 pl-4 text-sm text-violet-950/90 dark:text-violet-50/90">
              {expectLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-violet-200 bg-white p-5 shadow-sm dark:border-violet-900 dark:bg-zinc-900">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">Prep suggestions</h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Rule-based from combined text + cues (demo).</p>
            <ul className="mt-3 list-disc space-y-1 pl-4 text-sm text-zinc-700 dark:text-zinc-300">
              {prepLines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="text-xs font-medium text-zinc-600 dark:text-zinc-400">Transfer (hospital stage)</p>
            <TransferButtons
              actions={[{ label: "Transfer hospital", onClick: () => logHandoff("hospital — transfer → hospital") }]}
            />
          </div>
        </section>

        {/* ——— Handoff history ——— */}
        <section className="space-y-3" aria-labelledby="history-heading">
          <h2 id="history-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Handoff history
          </h2>
          <label className="block text-xs text-zinc-500 dark:text-zinc-400">
            Optional note (applied to the next transfer action)
            <textarea
              value={handoffNote}
              onChange={(e) => setHandoffNote(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              placeholder="e.g. Unit 42 en route"
            />
          </label>
          {handoffHistory.length === 0 ? (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">No transfers logged yet.</p>
          ) : (
            <ul className="rounded-2xl border border-zinc-200 bg-white p-4 text-sm dark:border-zinc-800 dark:bg-zinc-900">
              {handoffHistory.map((line, i) => (
                <li key={i} className="border-b border-zinc-100 py-2 last:border-0 dark:border-zinc-800">
                  {line}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
