# PARALLEL  One Project. Two Possible Futures.

**Explore decisions. Compare outcomes. Choose your future.**

PARALLEL is an AI-powered decision simulation platform built with Atlassian Forge and integrated with Jira.

It helps teams explore alternative project futures before making important decisions. Using real Jira project data, teams can simulate different scenarios, compare their potential impact, and make more informed decisions without modifying their original Jira issues.

## The Idea

Every project faces decisions that can change its direction.

What if a team adds more developers? What if a feature is postponed? What if a new capability is introduced before launch?

Instead of relying only on assumptions, PARALLEL allows teams to explore these possibilities through independent simulated universes.

## User Experience

PARALLEL displays Universe A and Universe B side by side, using violet and cyan to distinguish the two scenarios. These colors stay consistent from configuration to simulation results, making it easier to follow each scenario and compare outcomes.

## Key Features

### 1. Butterfly Moment
Create a decision point by describing an important project decision and why it matters.

### 2. Two Possible Universes
Explore two alternative futures:

- **Universe A:** A future based on an alternative decision.
- **Universe B:** A different approach or the original direction.

Each universe maintains an independent simulation state.

### 3. AI Scenario Planner
Use natural language to describe a project decision. Gemini helps generate structured alternative scenarios that users can review before running a simulation.

### 4. Simulation Engine
Apply proposed changes to simulated project data and explore how different decisions affect project metrics.

### 5. Impact Analysis & Comparison
Compare the alternative universes and understand their differences through project metrics and impact analysis.

### 6. Project Projections
Generate project projections using historical completion data and a hybrid throughput approach to estimate remaining work under explicit assumptions.

## How It Works

1. Select a Jira project.
2. Create a Butterfly Moment describing a decision.
3. Configure alternative scenarios manually or use the AI Scenario Planner.
4. Review the proposed scenarios.
5. Run the simulation.
6. Compare the outcomes of Universe A and Universe B.

**PARALLEL keeps simulations separate from the original Jira project data.**

## Technology Stack

| Technology | Purpose |
|---|---|
| Atlassian Forge | Application platform |
| Jira REST API | Project and issue data |
| JavaScript | Application logic |
| Node.js | Backend runtime |
| React | User interface |
| Vite | Frontend build tooling |
| Google Gemini | AI scenario planning |
| Forge KVS | Asynchronous planning job storage |

## Project Structure

```text
parallel/
├── src/
│   ├── index.js
│   ├── naturalLanguagePlanner.js
│   ├── plannerConsumer.js
│   ├── plannerJobs.js
│   ├── normalizer.js
│   ├── universe.js
│   ├── butterflyMoment.js
│   ├── simulation.js
│   ├── impactAnalysis.js
│   ├── comparison.js
│   ├── jiraHistory.js
│   ├── projection.js
│   └── storage.js
├── static/
│   └── hello-world/
│       ├── src/
│       ├── build/
│       └── package.json
├── tests/
│   └── parallel.test.mjs
├── manifest.yml
└── README.md
```

## Getting Started

### Requirements

- Node.js 24
- npm
- Atlassian account with access to a Jira site
- Atlassian Forge CLI
- Gemini API credentials for AI-powered planning

### Installation

Clone the repository:

```bash
git clone https://github.com/pbrouabah-arch/parallel.git
cd parallel
```

Install the root dependencies:

```bash
npm install
```

Install frontend dependencies:

```bash
cd static/hello-world
npm install
```

### Build the Frontend

From the `static/hello-world` directory:

```bash
npm run build
```

### Validate the Application

From the project root:

```bash
forge lint
```

Run the test suite:

```bash
node --test ./tests/parallel.test.mjs
```

### Deploy to Development

Authenticate with Forge if needed:

```bash
forge login
```

Deploy the application:

```bash
forge deploy --environment development
```

Install or upgrade the development installation:

```bash
forge.cmd install --upgrade --site bissou409.atlassian.net --product jira --environment development
```

Configure the required Gemini credentials securely before using AI-powered planning. Never commit API keys or secrets to the repository.

## Our Vision

Two possible futures are only the beginning.

We envision expanding PARALLEL to support multiple universes, allowing teams to explore several possible strategies and compare their outcomes simultaneously.

We also aim to deepen AI integration, taking inspiration from Atlassian Rovo, to create a more intelligent decision partner that can understand project context, identify risks and dependencies, and help teams discover better alternatives.

Our goal is to move beyond simply tracking project progress and help teams explore what could happen next.

---

**PARALLEL  One Project. Two Possible Futures.**

Built for Codegeist 2026.
