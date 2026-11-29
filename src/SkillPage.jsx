import { APP_VERSION } from "./version.js";

export const LINKS = {
  home: "/",
  download: "https://github.com/0xC0000094/callbackd/releases/latest/download/callbackd-skill.zip",
  release: "https://github.com/0xC0000094/callbackd/releases/latest",
  repo: "https://github.com/0xC0000094/callbackd",
};

const PLATFORMS = [
  {
    id: "claude-ai",
    name: "claude.ai",
    needs: "A paid Claude plan, with code execution turned on.",
    steps: [
      "Download callbackd-skill.zip. Do not unzip it.",
      "In Claude, open Settings > Capabilities and turn on \"Code execution and file creation\" (\"Create and edit files\" in the newer layout).",
      "Open Customize > Skills, click \"+\", then \"+ Create skill\" > \"Upload a skill\", and choose callbackd-skill.zip.",
      "Turn the callbackd skill on.",
      "In a new chat, ask \"Is this job posting legit?\" and paste the posting. Claude makes the report as an artifact.",
    ],
  },
  {
    id: "cowork",
    name: "Cowork",
    needs: "A paid Claude plan. Cowork uses the skills that are turned on in claude.ai.",
    steps: [
      "Install the skill on claude.ai with the steps above.",
      "Open Cowork and ask \"Is this job posting legit?\", with the posting pasted or in a connected folder.",
    ],
  },
  {
    id: "claude-code",
    name: "Claude Code",
    needs: "Claude Code. Use one way only: if the skill is already on your claude.ai account and you sign in with that account, Claude Code loads it, so skip these steps.",
    steps: [
      "Download callbackd-skill.zip.",
      "Unzip it into your personal skills folder (~/.claude/skills) or into a project's .claude/skills folder. You get a callbackd folder with SKILL.md in it.",
      "Start Claude Code and ask \"Is this job posting legit?\" with the posting. Claude saves the report as an HTML file and gives you its path.",
    ],
  },
];

export default function SkillPage() {
  return (
    <div className="min-h-full">
      <header className="border-b border-zinc-200 bg-white">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <a href={LINKS.home} className="text-xl font-bold text-zinc-900 tracking-tight">
            Callbackd
          </a>
          <div className="text-xs text-zinc-500">Job posting legitimacy analyzer</div>
        </div>
      </header>

      <main className="px-6 py-10">
        <div className="max-w-2xl mx-auto">
          <h1 className="text-3xl font-bold text-zinc-900 mb-2 text-center">Get the callbackd skill</h1>
          <p className="text-zinc-600 text-center mb-8">
            Run the callbackd check in your own Claude: the same nine categories, colors, and verdicts as this site.
            Your own Claude plan runs it, so you need no API key.
          </p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-10">
            <a href={LINKS.download} className="rounded-xl bg-zinc-900 px-5 py-3 text-center text-sm font-medium text-white hover:bg-zinc-800">
              Download callbackd-skill.zip
            </a>
            <a href={LINKS.release} className="rounded-xl border border-zinc-300 bg-white px-5 py-3 text-center text-sm font-medium text-zinc-900 hover:border-zinc-900">
              Release notes on GitHub
            </a>
          </div>

          <div className="space-y-6">
            {PLATFORMS.map((p) => (
              <section key={p.id} id={p.id} className="rounded-2xl border border-zinc-200 bg-white p-6">
                <h2 className="text-lg font-semibold text-zinc-900 mb-1">{p.name}</h2>
                <p className="text-sm text-zinc-500 mb-4">{p.needs}</p>
                <ol className="list-decimal pl-5 space-y-2 text-sm text-zinc-800">
                  {p.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-zinc-200 bg-white p-6 mt-6">
            <h2 className="text-lg font-semibold text-zinc-900 mb-2">What you get</h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-800">
              <li>Quick Check: the nine categories, each green, yellow, or red, with evidence, and an overall verdict.</li>
              <li>Deep Research, where Claude can search the web: the site's checks of the domain, the Internet Archive, and the page headers. The report says which checks ran.</li>
              <li>An HTML report named "YYYY-MM-DD - job title - company".</li>
            </ul>
          </section>
        </div>
      </main>

      <footer className="text-center text-xs text-zinc-400 py-8 space-x-3">
        <a href={LINKS.home} className="hover:text-zinc-900 underline">Analyze a posting</a>
        <span>·</span>
        <a href={LINKS.repo} className="hover:text-zinc-900 underline">GitHub</a>
        <span>·</span>
        <span>v{APP_VERSION}</span>
      </footer>
    </div>
  );
}
