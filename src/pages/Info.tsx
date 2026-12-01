import { PageHeader, Wrap } from '../components/ui'

export function Terms() {
  return (
    <>
      <PageHeader title="Terms of Service">Last updated November 30, 2026. Please read these terms before using ToolStack.</PageHeader>
      <Wrap className="max-w-3xl">
        <div className="card p-6 space-y-5 text-sm text-slate-700 leading-relaxed">
          <section><h2 className="font-semibold text-navy-900 text-base">1. What ToolStack is</h2><p className="mt-1">ToolStack helps small businesses find, compare and pilot AI tools. Scores and estimates are for general information only. They are not financial, legal or professional advice. Always confirm prices, terms and features with each vendor before you buy.</p></section>
          <section><h2 className="font-semibold text-navy-900 text-base">2. Your data</h2><p className="mt-1">We will try our best to keep your data safe. However, we make no guarantees that data stored or sent through ToolStack will always be secure, available or free from loss or unauthorized access. Do not enter passwords for other services, banking details, tax IDs, or customer or employee personal information.</p>
            <p className="mt-2">Your answers are saved in your browser. There are no accounts, and we do not store your answers on our server. If you use an AI feature, the related text is sent to Google's Gemini API to produce the result. Google's own terms apply to that text.</p></section>
          <section><h2 className="font-semibold text-navy-900 text-base">3. No liability</h2><p className="mt-1">ToolStack is provided as is, without warranties of any kind. To the fullest extent allowed by law, ToolStack and the people who run it are not liable for any wrongdoing, loss, damage or harm arising from your use of the site, including decisions you make based on its scores, estimates or recommendations, the actions of third-party tools or vendors, or any loss or exposure of data.</p></section>
          <section><h2 className="font-semibold text-navy-900 text-base">4. Third-party tools</h2><p className="mt-1">ToolStack does not sell, operate or endorse the tools it lists. Your use of any vendor is governed by that vendor's own terms and privacy policy.</p></section>
          <section><h2 className="font-semibold text-navy-900 text-base">5. Acceptable use</h2><p className="mt-1">Do not misuse the site or interfere with how it runs. We may block access for anyone who does.</p></section>
          <section><h2 className="font-semibold text-navy-900 text-base">6. Changes</h2><p className="mt-1">We may update these terms. Continuing to use ToolStack after a change means you accept the updated terms.</p></section>
        </div>
      </Wrap>
    </>
  )
}

const FREE = [
  'Describe your business in your own words; an AI agent builds your profile',
  'Ranked recommendations with scores explained',
  'Unlimited side-by-side comparisons, ranked by your priorities',
  '30-day pilot plan with weekly checklists',
  'Plain-English explanations from AI agents, when available on the server',
]
export function Pricing() {
  return (
    <>
      <PageHeader title="Pricing">ToolStack is free. Try every feature on your own business and see what it is worth to you.</PageHeader>
      <Wrap className="max-w-4xl">
        <div className="grid md:grid-cols-[1.2fr_1fr] gap-6 items-start">
          <section className="card p-6 border-2 !border-brand-700">
            <p className="text-sm font-semibold uppercase tracking-wide text-accent-700">Free plan</p>
            <p className="mt-2 text-4xl font-semibold text-navy-900">$0<span className="text-base font-normal text-slate-500"> per month</span></p>
            <p className="mt-1 text-sm text-slate-600">No credit card. No trial that runs out.</p>
            <ul className="mt-5 space-y-2 text-sm text-slate-700">{FREE.map(x => <li key={x} className="flex gap-2"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />{x}</li>)}</ul>
            <div className="mt-6 flex flex-wrap gap-2"><a href="#/assess" className="btn-primary">Describe my business</a></div>
          </section>
          <section className="space-y-4 text-sm text-slate-700">
            <div className="card p-5"><h2 className="font-semibold text-navy-900">Why is it free?</h2><p className="mt-1">The best way to know whether ToolStack helps is to use it on your own business. We would rather you try everything than guess from a feature list.</p></div>
            <div className="card p-5"><h2 className="font-semibold text-navy-900">Do the tools cost money?</h2><p className="mt-1">Some do. ToolStack shows each vendor's listed price and marks anything we could not confirm as Not Verified. You pay vendors directly, never through ToolStack.</p></div>
          </section>
        </div>
      </Wrap>
    </>
  )
}
