// What the site actually does with data. Keep this in sync with the server.
export function DataSafety() {
  return (
    <div className="rounded-lg border border-brand-200 bg-brand-50 p-4 text-sm text-slate-700">
      <p className="font-semibold text-navy-900">How we handle your answers</p>
      <ul className="mt-2 space-y-1 list-disc pl-5">
        <li>Your answers are saved in this browser so you can come back to them. Clearing your browser data removes them.</li>
        <li>There are no accounts, and we do not store your answers on our server.</li>
        <li>If you ask for a plain-English summary of a score, the tool details and your answers are sent through our server to Anthropic to write it, and are not stored.</li>
        <li>We never ask for passwords, banking details, tax IDs, or customer or employee information. Please leave them out of your notes.</li>
      </ul>
      <p className="mt-2 text-xs text-slate-500">We do our best to keep data safe but cannot guarantee it. See the <a href="#/terms" className="underline">Terms of Service</a>.</p>
    </div>
  )
}
