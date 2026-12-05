# CEFR A2-B English Composition

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-blue)](./LICENSE)
[![GitHub Actions: Deploy](https://github.com/BEROCHLU/cefr-a2b/actions/workflows/deploy.yml/badge.svg?branch=main)](https://github.com/BEROCHLU/cefr-a2b/actions/workflows/deploy.yml)

An interactive Japanese-to-English composition trainer designed for mastering practical English grammar and phrasing at the CEFR A2–B levels. Powered by the **OpenAI Responses API**, it provides flexible semantic grading, spoiler-free hints for retries, natural alternative phrasings, voice input and audio playback via the Web Speech API, and multi-turn AI coaching.

> **Note:** The application UI, source prompts, and coaching explanations are written in Japanese for Japanese speakers learning English.

![CEFR A2-B English Composition Screenshot](.github/image1.png)

---

## Key Features

- **Curated Grammar Datasets (1,573 Prompts Total)**
  - **基礎 / Basic**: 240 foundational prompts organized by grammatical structure.
  - **基礎・追加 / Basic Extra**: 100 supplementary foundational prompts for additional practice.
  - **標準 / Standard**: 152 core prompts covering relative pronouns/adverbs, participles, causative/perception verbs, infinitive constructions, and indirect questions.
  - **標準・追加 / Standard Extra**: 67 supplementary prompts for extended practice.
  - **上級1 / Advanced 1**: 413 prompts on it constructions, relatives, modals, infinitives, participles, and gerunds.
  - **上級1・追加 / Advanced 1 Extra**: 133 supplementary prompts on the same grammar topics.
  - **上級2 / Advanced 2**: 350 prompts on conditionals, time expressions, comparisons, conjunctions, negation, concession, and other structures.
  - **上級2・追加 / Advanced 2 Extra**: 118 supplementary prompts on conditionals and other advanced structures.
- **Category-Clustered Scheduling**
  - Automatically groups up to 4 uncompleted prompts from the same grammatical category in a row to reinforce structural patterns before switching to a new random category.
- **Flexible, Spoiler-Free AI Evaluation**
  - Uses OpenAI Structured Outputs (`json_schema`) to classify answers into `pass`, `close`, or `fail`.
  - Accepts natural, idiomatic, and conversational English equivalents beyond rigid textbook answers.
  - **Spoiler-Free Feedback**: When an answer is `close` or `fail`, the evaluation gives concise grammatical hints and withholds the model answer and full translations so learners can self-correct.
  - The **Pass (`パス`)** button skips the current prompt. Uncompleted prompts can appear again later.
  - The **Show Answer (`解答`)** button fills the editable input with the current prompt’s model answer. Learners can then submit it for evaluation.
  - Upon passing, the app displays the reference answer with audio playback, a natural CEFR A2–B2 alternative when available, one-point feedback, and a **Repeat (`↺ もう一度`)** button.
- **Stateful Multi-Turn AI Coach Q&A & Bookmarks**
  - Ask follow-up questions about nuances, word choices, or custom sentences directly within each prompt.
  - Maintains multi-turn conversation and reasoning context via OpenAI's `previous_response_id` and automatic context compaction, rendered cleanly in Markdown.
  - Bookmark helpful Q&A exchanges to review anytime or jump directly back to the associated question.
- **English Voice Input & TTS Playback**
  - Built-in microphone support (`en-US`) and model-answer text-to-speech (`speechSynthesis`) powered by the browser's Web Speech API.
- **Zero-Signup Local Persistence**
  - Tracks per-dataset completion progress and saved Q&A bookmarks in `localStorage`, complete with a filterable progress modal (`All` / `Uncompleted` / `Completed`) and direct question jumping.

---

## Tech Stack

- **Frontend**: TypeScript, Vite, Marked, Web Speech API, CSS3
- **Backend**: PHP 8.5 (`cURL` proxy to `https://api.openai.com/v1/responses`)
- **AI Integration**: OpenAI Responses API (Structured Outputs & Stateful Multi-Turn Responses)

---

## Project Structure

```text
cefr-a2b/
├── .github/
│   └── workflows/
│       └── deploy.yml             # FTPS deployment on main pushes and manual runs
├── index.html                     # Application entry HTML
├── prompt/
│   ├── system.md                  # System prompt for composition evaluation
│   └── system-ask.md              # System prompt for multi-turn AI Q&A
├── public/
│   ├── api.php                    # PHP 8.5 backend endpoint for OpenAI Responses API
│   └── config.openai.php          # PHP backend configuration (reads OPENAI_API_KEY)
├── scripts/
│   └── dev-php.js                 # Dev launcher for PHP's built-in web server
├── src/
│   ├── main.ts                    # Core state management, DOM UI logic, and API client
│   ├── style.css                  # Application stylesheet
│   ├── types.ts                   # TypeScript type definitions
│   ├── version.ts                 # Standalone application version constant
│   ├── data/
│   │   ├── phrases-u2.ts          # Basic dataset (240 items)
│   │   ├── phrases-u2-extra.ts    # Basic Extra dataset (100 items)
│   │   ├── phrases-u3.ts          # Standard dataset (152 items)
│   │   ├── phrases-u3-extra.ts    # Standard Extra dataset (67 items)
│   │   ├── phrases-m1.ts          # Advanced 1 dataset (413 items)
│   │   ├── phrases-m1-extra.ts    # Advanced 1 Extra dataset (133 items)
│   │   ├── phrases-m2.ts          # Advanced 2 dataset (350 items)
│   │   └── phrases-m2-extra.ts    # Advanced 2 Extra dataset (118 items)
│   └── utils/
│       ├── progressShare.ts       # Progress sharing and backup encoding
│       └── speechRecognition.ts   # Web Speech API wrapper
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## Prerequisites

- **Node.js** (v22.12+) 
- **PHP 8.5** (with `curl` and `mbstring` extensions enabled)
- An **OpenAI API key**

---

## Getting Started (Local Development)

### 1. Install dependencies

```bash
npm install
```

### 2. Set your OpenAI API key

Set the `OPENAI_API_KEY` environment variable in your OS or shell before starting the dev server (`public/config.openai.php` reads it automatically; model and separate reasoning effort levels for evaluation and Q&A—`low | medium | high | xhigh`—can also be adjusted there):

```bash
# macOS / Linux
export OPENAI_API_KEY="sk-proj-your-api-key"

# Windows (PowerShell)
$env:OPENAI_API_KEY="sk-proj-your-api-key"
```

### 3. Start the development servers

```bash
npm run dev
```

This single command concurrently launches:
- **Vite dev server** on `http://localhost:5173` (automatically opens your default external browser so Web Speech API microphone permissions work properly).
- **PHP built-in server** on `http://localhost:8000` serving `public/` (proxied from Vite via `/api.php`).
  - *Note:* `scripts/dev-php.js` automatically resolves `php` from your system `PATH` or standard Windows installations (`C:\xampp\php\php.exe`, `C:\php\php.exe`).

---

## Production Build & Deployment

### 1. Build the frontend

```bash
npm run build
```

Vite compiles TypeScript and bundles static assets—alongside `public/api.php` and `public/config.openai.php`—into the `dist/` directory.

### 2. Deploy to a PHP-capable web server

1. Upload the contents of `dist/` to your target public directory, and upload `prompt/` (`system.md` and `system-ask.md`) **one level above** the directory containing `api.php` (i.e., `../prompt/` relative to `api.php`):
   ```text
   /your-server-root/
   ├── prompt/
   │   ├── system.md
   │   └── system-ask.md
   └── dist/                 # Publicly served directory (or public_html/)
       ├── index.html
       ├── api.php
       ├── config.openai.php
       └── assets/
   ```
   *(If `prompt/` resides inside `public_html/`, block direct HTTP access to `.md` files and `config.openai.php` via `.htaccess`, e.g., `<FilesMatch "\.md$"> Require all denied </FilesMatch>` and `<Files "config.openai.php"> Require all denied </Files>`. Automated FTPS deployment is also configured in `.github/workflows/deploy.yml`.)*
2. Provide the `OPENAI_API_KEY` environment variable on the server (e.g., `SetEnv OPENAI_API_KEY "..."` in `.htaccess`).

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts Vite (`:5173`) and the PHP built-in server (`:8000`) concurrently |
| `npm run dev:vite` | Starts only the Vite frontend server |
| `npm run build` | Type-checks with `tsc` and builds production assets into `dist/` |
| `npm run preview` | Previews the production frontend build locally |

---

## Demo

- https://ss1.xrea.com/pleasecov.g2.xrea.com/cefr-a2b/dist/

---

## License

Released under the [CC BY-NC 4.0 (Creative Commons Attribution-NonCommercial 4.0 International)](./LICENSE) license. Commercial use is strictly prohibited.
