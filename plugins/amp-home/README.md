# Amp home

A home page in Amp's style: what needs you, what is at work, the latest sessions, your Claude plan's limits and your
Pi's settings, on one page. It is an app called **Home**: the Pi mark at the bottom of Amp's rail opens it, as does the app switcher (⌘K, Switch
app); make it what your Pi opens on with **Start Pi here**. It needs the Amp layout plugin.

## The page

- **The greeting:** good morning, afternoon or evening, with your first name, and one sentence saying how many
  sessions wait for you and how many are working.
- **New session** (top right): opens the start screen ("What do you want to do?"), where you choose the project and
  write your first message; the project of your last session is chosen to begin with.
- **Needs you:** the sessions asking you something and those whose run failed, the newest first, each with its project,
  why it is there and how long ago. Press one to open it. When nothing waits: "All caught up".
- **Working now:** the sessions at work, each with its project, what it is doing ("Running bash") and how long it has
  been at it, counting up every second. Hidden while nothing works.
- **Earlier:** the latest other sessions on your Pi, the ones you can see, with their project and how long ago they
  were last active. **All sessions** opens the Threads list in the coding app.

On the side:

- **Plan limits:** your Claude subscription's five-hour and weekly limits, each with a ring of what you have used, when
  it starts again and the share used. It needs the Model usage and Anthropic usage plugins and an Anthropic model
  provider signed in with a Claude account; without them the section isn't shown. The numbers are read only while the
  page is on screen.
- **Your Pi:** Models (how many model providers new sessions can use), New sessions (the model and thinking level new
  sessions start with), Settings, and Show me around (the tour, for owners, while the onboarding plugin is on). Each
  opens the setting in the coding app.
- **Start Pi here** (owners only): on, this page is what your Pi opens on, for everyone on it. Off, it opens on Pi's
  own Home again. It is the same setting as Start app under This Pi in your preferences.

On a narrow screen the side moves below the sessions. The page follows the Amp look's colours and type, light and dark.
