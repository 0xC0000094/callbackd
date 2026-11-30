import { APP_VERSION } from "./version.js";

export const LINKS = {
  home: "/",
  download: "https://github.com/0xC0000094/callbackd/releases/latest/download/callbackd-skill.zip",
  release: "https://github.com/0xC0000094/callbackd/releases/latest",
  repo: "https://github.com/0xC0000094/callbackd",
  // The prompt for assistants without skills, on this page (task #79 fills the section).
  otherModels: "#other-models",
  prompt: "/callbackd-prompt.md",
  // The official help pages that each platform's steps come from (read 2026-11-29).
  help: {
    usingSkills: "https://support.claude.com/en/articles/12512180-using-skills-in-claude",
    customSkills: "https://support.claude.com/en/articles/12512198-creating-custom-skills",
    webSearch: "https://support.claude.com/en/articles/10684626-enabling-and-using-web-search",
    files: "https://support.claude.com/en/articles/12111783-create-and-edit-files-with-claude",
    cowork: "https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork",
    codeSkills: "https://code.claude.com/docs/en/skills",
    codeTools: "https://code.claude.com/docs/en/tools-reference",
  },
};

export const PLATFORMS = [
  {
    id: "claude-ai",
    name: "claude.ai",
    needs: "",
    steps: [
      "Download callbackd-skill.zip. Do not unzip it: claude.ai takes the ZIP, with the callbackd folder at its root.",
      "Open Settings > Capabilities and turn on \"Code execution and file creation\" (\"Create and edit files\" in the newer layout).",
      "On the same page, keep \"Allow network egress\" on, so the skill's domain checks can run. If it is off, the skill uses Claude's web search for the same facts.",
      "Open Customize > Skills (claude.ai/customize/skills), click \"+\", choose \"+ Create skill\", then \"Upload a skill\", and choose callbackd-skill.zip.",
      "Turn on the callbackd skill with the toggle next to it.",
      "In a new chat, turn on web search: click \"+\" in the lower left and choose \"Web search\" (a checkmark shows). In the new Claude experience there is no toggle, and Claude searches when it helps.",
      "Ask \"Is this job posting legit?\" and paste the posting. Claude runs Deep Research and makes the report as an artifact.",
    ],
    update: "To update: in Customize > Skills, open callbackd, turn it off, click \"...\" > Delete, and upload the new ZIP. The help pages describe delete and upload, not an in-place update.",
    sources: ["usingSkills", "customSkills", "files", "webSearch"],
  },
  {
    id: "cowork",
    name: "Cowork",
    // The official Cowork page: "Cowork is available to paid Claude plans (Pro, Max, Ultra, Team, Enterprise) only."
    needs: "Cowork is available on paid Claude plans. It loads the skills that are turned on for your claude.ai account, at the start of each session.",
    promptPointer: true,
    steps: [
      "Install the skill on claude.ai with the steps above.",
      "Start a new Cowork session, so it loads the skill.",
      "Ask \"Is this job posting legit?\", with the posting pasted or in a folder you connected. Cowork can search the web, unless a Team or Enterprise owner turned web search off.",
    ],
    update: "To update: update it on claude.ai, then start a new Cowork session.",
    sources: ["codeSkills", "cowork", "usingSkills"],
  },
  {
    id: "claude-code",
    name: "Claude Code",
    needs: "Claude Code. Use one way only: if the skill is on your claude.ai account and you sign in with that account, Claude Code loads it, so skip these steps.",
    steps: [
      "Download callbackd-skill.zip.",
      "Unzip it into your personal skills folder (~/.claude/skills, for all your projects) or into a project's .claude/skills folder. You get a callbackd folder with SKILL.md in it.",
      "In Claude Code, run /skills and check that callbackd is listed. If it is not, run /reload-skills.",
      "Ask \"Is this job posting legit?\" with the posting. When Claude Code asks to use web search or web fetch, allow it: Deep Research needs them.",
      "Claude saves the report as an HTML file and gives you its path.",
    ],
    update: "To update or remove: replace the callbackd folder with the new one, or delete it. Claude Code picks up the change in the current session.",
    sources: ["codeSkills", "codeTools"],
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
          <p className="text-zinc-700 text-center mb-8" data-testid="free-line">
            The callbackd skill is free to download. Can't use skills, or you use another AI assistant?{" "}
            <a href={LINKS.otherModels} className="font-medium underline">Use the prompt instead.</a>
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
                {p.needs && (
                  <p className="text-sm text-zinc-500 mb-4">
                    {p.needs}
                    {p.promptPointer && (
                      <>
                        {" "}Not on a paid plan? <a href={LINKS.otherModels} className="underline">Use the prompt instead.</a>
                      </>
                    )}
                  </p>
                )}
                <ol className="list-decimal pl-5 space-y-2 text-sm text-zinc-800">
                  {p.steps.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <p className="text-sm text-zinc-600 mt-4">{p.update}</p>
                <p className="text-xs text-zinc-500 mt-3">
                  From the official help:{" "}
                  {p.sources.map((k, n) => (
                    <span key={k}>
                      {n > 0 && " · "}
                      <a href={LINKS.help[k]} className="underline hover:text-zinc-900" target="_blank" rel="noopener noreferrer">
                        {new URL(LINKS.help[k]).pathname.split("/").pop().replace(/^\d+-/, "").replaceAll("-", " ")}
                      </a>
                    </span>
                  ))}
                </p>
              </section>
            ))}
          </div>

          <section className="rounded-2xl border border-zinc-200 bg-white p-6 mt-6">
            <h2 className="text-lg font-semibold text-zinc-900 mb-2">What you get</h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-800">
              <li>Deep Research, where Claude can search the web: the nine categories, each green, yellow, or red, with evidence, and an overall verdict. It runs the site's checks of the domain, the Internet Archive, and the page headers, and the report says which checks ran.</li>
              <li>For a quick check of the posting text only, use the website's Quick Check.</li>
              <li>An HTML report named "YYYY-MM-DD - job title - company".</li>
            </ul>
          </section>

          <section id="other-models" className="rounded-2xl border border-zinc-200 bg-white p-6 mt-6">
            <h2 className="text-lg font-semibold text-zinc-900 mb-2">Other models</h2>
            <p className="text-sm text-zinc-800 mb-3">
              Can't use skills, or you use another AI assistant, such as ChatGPT or Gemini? Use the same Deep Research
              check as one prompt. Turn on web search, paste the prompt into a new chat, and add the job posting where
              the prompt says.
            </p>
            <a href={LINKS.prompt} download className="inline-block rounded-xl border border-zinc-300 bg-white px-5 py-3 text-sm font-medium text-zinc-900 hover:border-zinc-900">
              Download the prompt (callbackd-prompt.md)
            </a>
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
